/**
 * Release a single milestone from escrow (10% fee + Paystack transfer).
 */
import { FEE_PERCENT } from "./release-payout";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type SupabaseLike = any;

export type MilestoneRow = {
  id: string;
  contract_id: string;
  title: string;
  amount: number | string;
  payment_status?: string | null;
  status?: string | null;
};

export type ContractParties = {
  id: string;
  client_id: string;
  freelancer_id: string;
  title?: string | null;
  currency?: string | null;
  disputed_at?: string | null;
  status?: string | null;
};

export type MilestoneReleaseResult =
  | {
      ok: true;
      fee: number;
      payout: number;
      transferOk: boolean;
      softFail: boolean;
      transferMessage?: string;
      alreadyReleased?: boolean;
      contractCompleted?: boolean;
    }
  | { ok: false; error: string; code?: string };

async function bumpEarnings(
  supabase: SupabaseLike,
  freelancerId: string,
  payout: number,
  incrementJobs: boolean
) {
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
        jobs_completed: incrementJobs
          ? Number(prof.jobs_completed || 0) + 1
          : Number(prof.jobs_completed || 0),
      })
      .eq("id", freelancerId);
  }
}

export async function releaseMilestonePayout(
  supabase: SupabaseLike,
  contract: ContractParties,
  milestone: MilestoneRow,
  options: { source: "client" | "auto" }
): Promise<MilestoneReleaseResult> {
  if (contract.status === "disputed" || contract.disputed_at) {
    return {
      ok: false,
      error: "Contract is disputed. Resolve the dispute before releasing a milestone.",
      code: "disputed",
    };
  }

  if (
    milestone.payment_status === "released" ||
    milestone.status === "completed"
  ) {
    return {
      ok: true,
      alreadyReleased: true,
      fee: 0,
      payout: 0,
      transferOk: false,
      softFail: false,
    };
  }

  if (milestone.payment_status !== "escrowed") {
    return {
      ok: false,
      error: "Milestone must be in escrow before release",
      code: "not_escrowed",
    };
  }

  const amount = Number(milestone.amount);
  const fee = Math.round(amount * (FEE_PERCENT / 100) * 100) / 100;
  const payout = Math.round((amount - fee) * 100) / 100;
  const currency = contract.currency || "NGN";
  const label = `${contract.title || "Contract"} · ${milestone.title}`;
  const isAuto = options.source === "auto";

  const { data: freelancer } = await supabase
    .from("profiles")
    .select(
      "paystack_recipient_code, account_number, bank_code, account_name, full_name"
    )
    .eq("id", contract.freelancer_id)
    .single();

  if (!freelancer?.paystack_recipient_code && !freelancer?.account_number) {
    return {
      ok: false,
      error:
        "Freelancer has not added payout bank details yet. Ask them to update Settings → Payout.",
      code: "no_bank",
    };
  }

  const secretKey = process.env.PAYSTACK_SECRET_KEY;
  if (!secretKey) {
    return { ok: false, error: "Paystack not configured", code: "paystack_config" };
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
      return {
        ok: false,
        error: recipData?.message || "Could not create transfer recipient",
        code: "recipient_failed",
      };
    }
    recipientCode = recipData.data.recipient_code;
    await supabase
      .from("profiles")
      .update({ paystack_recipient_code: recipientCode })
      .eq("id", contract.freelancer_id);
  }

  const transferRef = `qizq_ms_${milestone.id.replace(/-/g, "").slice(0, 10)}_${Date.now()}`;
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
      reason: `Qizq milestone: ${label}`,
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
    return { ok: false, error: msg, code: "transfer_failed" };
  }

  const now = new Date().toISOString();

  const { data: updatedRows, error: updateError } = await supabase
    .from("contract_milestones")
    .update({
      payment_status: "released",
      status: "completed",
      platform_fee_percent: FEE_PERCENT,
      platform_fee_amount: fee,
      freelancer_payout_amount: payout,
      released_at: now,
      paystack_transfer_reference: transferRef,
      updated_at: now,
    })
    .eq("id", milestone.id)
    .eq("payment_status", "escrowed")
    .select("id");

  if (updateError) {
    return {
      ok: false,
      error: "Could not update milestone after transfer",
      code: "update_failed",
    };
  }

  if (!updatedRows?.length) {
    return {
      ok: true,
      alreadyReleased: true,
      fee,
      payout,
      transferOk: false,
      softFail: false,
    };
  }

  // Complete parent contract only when every milestone is released
  const { data: siblings } = await supabase
    .from("contract_milestones")
    .select("id, payment_status")
    .eq("contract_id", contract.id);

  const allReleased =
    (siblings || []).length > 0 &&
    (siblings || []).every((s: { payment_status: string }) => s.payment_status === "released");

  if (allReleased) {
    await supabase
      .from("contracts")
      .update({
        payment_status: "released",
        status: "completed",
        completed_at: now,
        released_at: now,
        updated_at: now,
      })
      .eq("id", contract.id);
  }

  await bumpEarnings(supabase, contract.freelancer_id, payout, allReleased);

  await supabase.from("transactions").insert([
    {
      contract_id: contract.id,
      user_id: contract.freelancer_id,
      counterparty_id: contract.client_id,
      type: "payout",
      amount: payout,
      currency,
      status: transferOk ? "completed" : "pending",
      description: isAuto
        ? `Auto-release milestone “${milestone.title}” (after ${FEE_PERCENT}% fee)`
        : `Milestone payout “${milestone.title}” (after ${FEE_PERCENT}% fee)`,
      paystack_reference: transferRef,
      metadata: {
        milestone_id: milestone.id,
        platform_fee: fee,
        gross: amount,
        soft_fail: softFail || false,
        transfer_message: transferOk ? null : msg,
        auto_release: isAuto,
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
      description: `Platform fee (${FEE_PERCENT}%) on milestone “${milestone.title}”`,
      paystack_reference: transferRef,
      metadata: { milestone_id: milestone.id, gross: amount, payout },
    },
  ]);

  await supabase.rpc("create_notification", {
    p_user_id: contract.freelancer_id,
    p_type: "payment_released",
    p_title: isAuto ? "Milestone auto-released" : "Milestone released",
    p_body: `Payment for “${milestone.title}” was released to you.`,
    p_data: {
      contract_id: contract.id,
      milestone_id: milestone.id,
      payout,
    },
    p_link: `/contracts/${contract.id}`,
  });

  return {
    ok: true,
    fee,
    payout,
    transferOk: !!transferOk,
    softFail: !!softFail,
    transferMessage: softFail ? msg : undefined,
    contractCompleted: allReleased,
  };
}
