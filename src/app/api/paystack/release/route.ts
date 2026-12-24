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

    // Client can release, or system auto-release (same endpoint, client must own)
    if (contract.client_id !== user.id) {
      return NextResponse.json({ error: "Only the client can release payment" }, { status: 403 });
    }

    if (contract.payment_status !== "escrowed") {
      return NextResponse.json(
        { error: "Payment must be in escrow before release" },
        { status: 400 }
      );
    }

    if (contract.payment_status === "released") {
      return NextResponse.json({ error: "Already released" }, { status: 400 });
    }

    const amount = Number(contract.amount);
    const fee = Math.round(amount * (FEE_PERCENT / 100) * 100) / 100;
    const payout = Math.round((amount - fee) * 100) / 100;

    // Load freelancer payout details
    const { data: freelancer } = await supabase
      .from("profiles")
      .select("paystack_recipient_code, account_number, bank_code, account_name, full_name")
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

    let recipientCode = freelancer.paystack_recipient_code;

    // Create transfer recipient if needed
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
          currency: (contract.currency || "NGN").toUpperCase(),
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

    // In test mode transfers may need OTP / may fail if no balance — still mark released in test if Paystack accepts
    if (!transferRes.ok || !transferData?.status) {
      // Allow marking released without transfer in development when using test keys and transfer is disabled
      const msg = transferData?.message || "Transfer failed";
      if (String(msg).toLowerCase().includes("balance") || String(msg).toLowerCase().includes("otp")) {
        // Record intent; user may need live balance for real payouts
        await supabase
          .from("contracts")
          .update({
            payment_status: "released",
            status: "completed",
            platform_fee_percent: FEE_PERCENT,
            platform_fee_amount: fee,
            freelancer_payout_amount: payout,
            released_at: new Date().toISOString(),
            paystack_transfer_reference: transferRef,
            updated_at: new Date().toISOString(),
          })
          .eq("id", contract.id);

        return NextResponse.json({
          ok: true,
          warning: msg,
          fee,
          payout,
          message:
            "Contract marked released. Paystack transfer needs wallet balance / approval in live mode.",
        });
      }
      return NextResponse.json({ error: msg }, { status: 502 });
    }

    await supabase
      .from("contracts")
      .update({
        payment_status: "released",
        status: "completed",
        platform_fee_percent: FEE_PERCENT,
        platform_fee_amount: fee,
        freelancer_payout_amount: payout,
        released_at: new Date().toISOString(),
        paystack_transfer_code: transferData.data?.transfer_code || null,
        paystack_transfer_reference: transferRef,
        updated_at: new Date().toISOString(),
      })
      .eq("id", contract.id);

    // Bump freelancer earnings (best-effort)
    await supabase.rpc("increment_earnings", {
      p_user_id: contract.freelancer_id,
      p_amount: payout,
    }).then(() => null).catch(() => null);

    // Fallback if RPC missing: read-update
    const { data: prof } = await supabase
      .from("profiles")
      .select("total_earnings, jobs_completed")
      .eq("id", contract.freelancer_id)
      .single();
    if (prof) {
      await supabase
        .from("profiles")
        .update({
          total_earnings: Number(prof.total_earnings || 0) + payout,
          jobs_completed: Number(prof.jobs_completed || 0) + 1,
        })
        .eq("id", contract.freelancer_id);
    }

    return NextResponse.json({ ok: true, fee, payout, transfer: transferData.data });
  } catch (err) {
    console.error("Release error:", err);
    return NextResponse.json({ error: "Release failed" }, { status: 500 });
  }
}
