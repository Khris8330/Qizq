import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const FEE_PERCENT = 10;

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { contractId } = await req.json();
    if (!contractId) {
      return NextResponse.json({ error: "contractId required" }, { status: 400 });
    }

    const { data: contract, error } = await supabase
      .from("contracts")
      .select("*")
      .eq("id", contractId)
      .single();

    if (error || !contract) {
      return NextResponse.json({ error: "Contract not found" }, { status: 404 });
    }

    if (contract.client_id !== user.id) {
      return NextResponse.json(
        { error: "Only the client can release payment" },
        { status: 403 }
      );
    }

    // Idempotent: already released → success, no second transfer
    if (
      contract.payment_status === "released" ||
      contract.status === "completed"
    ) {
      return NextResponse.json({
        ok: true,
        alreadyReleased: true,
        fee: contract.platform_fee_amount ?? null,
        payout: contract.freelancer_payout_amount ?? null,
        message: "Payment was already released for this contract.",
      });
    }

    // Block release while disputed
    if (contract.status === "disputed" || contract.disputed_at) {
      return NextResponse.json(
        {
          error:
            "This contract is in dispute. Payment cannot be released until the dispute is resolved.",
        },
        { status: 400 }
      );
    }

    if (contract.payment_status !== "escrowed") {
      return NextResponse.json(
        { error: "Payment must be in escrow before release" },
        { status: 400 }
      );
    }

    // Prefer normal delivery path; still allow if already in review-ready states
    const allowedStatus = ["delivered", "active", "in_progress"];
    if (contract.status && !allowedStatus.includes(contract.status)) {
      return NextResponse.json(
        {
          error: `Cannot release while contract status is “${contract.status}”.`,
        },
        { status: 400 }
      );
    }

    const amount = Number(contract.amount);
    const fee = Math.round(amount * (FEE_PERCENT / 100) * 100) / 100;
    const payout = Math.round((amount - fee) * 100) / 100;
    const currency = contract.currency || "NGN";

    const { data: freelancer } = await supabase
      .from("profiles")
      .select(
        "paystack_recipient_code, account_number, bank_code, account_name, full_name"
      )
      .eq("id", contract.freelancer_id)
      .single();

    if (!freelancer?.paystack_recipient_code && !freelancer?.account_number) {
      return NextResponse.json(
        {
          error:
            "Freelancer has not added payout bank details yet. Ask them to update Settings → Payout.",
        },
        { status: 400 }
      );
    }

    const secretKey = process.env.PAYSTACK_SECRET_KEY;
    if (!secretKey) {
      return NextResponse.json({ error: "Paystack not configured" }, { status: 500 });
    }

    let recipientCode = freelancer.paystack_recipient_code as string | null;

    if (!recipientCode && freelancer.account_number && freelancer.bank_code) {
      const recipRes = await fetch("https://api.paystack.co/transferrecipient", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${secretKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          type: "nuban",
          name: freelancer.account_name || freelancer.full_name || "Freelancer",
          account_number: freelancer.account_number,
          bank_code: freelancer.bank_code,
          currency: currency.toUpperCase(),
        }),
      });
      const recipData = await recipRes.json();
      if (!recipRes.ok || !recipData?.status) {
        return NextResponse.json(
          { error: recipData?.message || "Could not create transfer recipient" },
          { status: 502 }
        );
      }
      recipientCode = recipData.data.recipient_code;
      await supabase
        .from("profiles")
        .update({ paystack_recipient_code: recipientCode })
        .eq("id", contract.freelancer_id);
    }

    const transferRef = `qizq_rel_${contract.id.replace(/-/g, "").slice(0, 10)}_${Date.now()}`;
    const amountKobo = Math.round(payout * 100);

    const transferRes = await fetch("https://api.paystack.co/transfer", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secretKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        source: "balance",
        amount: amountKobo,
        recipient: recipientCode,
        reason: `Qizq contract: ${contract.title}`,
        reference: transferRef,
      }),
    });

    const transferData = await transferRes.json();
    const transferOk = transferRes.ok && transferData?.status;
    const msg = transferData?.message || "Transfer failed";
    const softFail =
      !transferOk &&
      (String(msg).toLowerCase().includes("balance") ||
        String(msg).toLowerCase().includes("otp"));

    if (!transferOk && !softFail) {
      return NextResponse.json({ error: msg }, { status: 502 });
    }

    const now = new Date().toISOString();

    // Optimistic lock: only complete if still escrowed (blocks race with cron)
    const { data: updatedRows, error: updateError } = await supabase
      .from("contracts")
      .update({
        payment_status: "released",
        status: "completed",
        platform_fee_percent: FEE_PERCENT,
        platform_fee_amount: fee,
        freelancer_payout_amount: payout,
        released_at: now,
        paystack_transfer_code: transferData.data?.transfer_code || null,
        paystack_transfer_reference: transferRef,
        completed_at: now,
        updated_at: now,
      })
      .eq("id", contract.id)
      .eq("payment_status", "escrowed")
      .select("id");

    if (updateError) {
      console.error("Release update error:", updateError);
      return NextResponse.json(
        { error: "Could not update contract after transfer" },
        { status: 500 }
      );
    }

    if (!updatedRows?.length) {
      // Another process (e.g. auto-release) won the race
      return NextResponse.json({
        ok: true,
        alreadyReleased: true,
        message:
          "Payment was already released by another process. No duplicate payout was applied in-app.",
      });
    }

    await bumpEarnings(supabase, contract.freelancer_id, payout);

    await supabase.from("transactions").insert([
      {
        contract_id: contract.id,
        user_id: contract.freelancer_id,
        counterparty_id: contract.client_id,
        type: "payout",
        amount: payout,
        currency,
        status: transferOk ? "completed" : "pending",
        description: `Payout for “${contract.title}” (after ${FEE_PERCENT}% fee)`,
        paystack_reference: transferRef,
        metadata: {
          platform_fee: fee,
          gross: amount,
          soft_fail: softFail || false,
          transfer_message: transferOk ? null : msg,
        },
      },
      {
        contract_id: contract.id,
        user_id: contract.client_id,
        counterparty_id: contract.freelancer_id,
        type: "platform_fee",
        amount: fee,
        currency,
        status: "completed",
        description: `Platform fee (${FEE_PERCENT}%) on “${contract.title}”`,
        paystack_reference: transferRef,
        metadata: { gross: amount, payout },
      },
    ]);

    await supabase.rpc("create_notification", {
      p_user_id: contract.freelancer_id,
      p_type: "payment_released",
      p_title: "Payment released",
      p_body: `Payment for “${contract.title}” was released to you.`,
      p_data: { contract_id: contract.id, payout },
      p_link: `/contracts/${contract.id}/receipt`,
    });

    return NextResponse.json({
      ok: true,
      fee,
      payout,
      warning: softFail ? msg : undefined,
      message: softFail
        ? "Contract marked released. Paystack transfer needs wallet balance / approval in live mode."
        : undefined,
      transfer: transferData.data || null,
    });
  } catch (err) {
    console.error("Release error:", err);
    return NextResponse.json({ error: "Release failed" }, { status: 500 });
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function bumpEarnings(supabase: any, freelancerId: string, payout: number) {
  const { data: prof } = await supabase
    .from("profiles")
    .select("total_earnings, jobs_completed")
    .eq("id", freelancerId)
    .single();

  if (prof) {
    await supabase
      .from("profiles")
      .update({
        total_earnings: Number(prof.total_earnings || 0) + payout,
        jobs_completed: Number(prof.jobs_completed || 0) + 1,
      })
      .eq("id", freelancerId);
  }
}
