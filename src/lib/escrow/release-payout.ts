/**
 * Shared escrow release: fee, Paystack transfer, optimistic contract update, ledger, earnings.
 * Used by client release and auto-release cron.
 */

import { notifyServer } from "@/lib/notify-server";

export const FEE_PERCENT = 10;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type SupabaseLike = any;

export type ContractRow = {
  id: string;
  client_id: string;
  freelancer_id: string;
  amount: number | string;
  currency?: string | null;
  title?: string | null;
  payment_status?: string | null;
  status?: string | null;
  disputed_at?: string | null;
};

export type ReleasePayoutResult =
  | {
      ok: true;
      fee: number;
      payout: number;
      transferOk: boolean;
      softFail: boolean;
      transferMessage?: string;
      transferRef: string;
      transfer?: unknown;
      alreadyReleased?: boolean;
    }
  | {
      ok: false;
      error: string;
      code?:
        | "no_bank"
        | "paystack_config"
        | "transfer_failed"
        | "update_failed"
        | "race"
        | "recipient_failed";
    };

async function bumpEarnings(
  supabase: SupabaseLike,
  freelancerId: string,
  payout: number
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
        jobs_completed: Number(prof.jobs_completed || 0) + 1,
      })
      .eq("id", freelancerId);
  }
}

/** Paystack errors where we still complete the contract in-app and leave payout pending. */
function isSoftTransferFailure(message: string): boolean {
  const m = message.toLowerCase();
  return (
    m.includes("balance") ||
    m.includes("otp") ||
    m.includes("third party") ||
    m.includes("third-party") ||
    m.includes("starter business") ||
    m.includes("starter") ||
    m.includes("not enabled") ||
    m.includes("transfer is not available") ||
    m.includes("insufficient")
  );
}

/**
 * Attempt Paystack transfer and mark contract released if still escrowed.
 * source: "client" | "auto"
 *
 * If Paystack blocks the transfer (e.g. starter business cannot do third-party
 * payouts), we still mark the contract completed so product flows (reviews,
 * receipts) can continue. Payout stays pending until Paystack is upgraded.
 */
export async function releaseEscrowPayout(
  supabase: SupabaseLike,
  contract: ContractRow,
  options: { source: "client" | "auto" }
): Promise<ReleasePayoutResult> {
  const amount = Number(contract.amount);
  const fee = Math.round(amount * (FEE_PERCENT / 100) * 100) / 100;
  const payout = Math.round((amount - fee) * 100) / 100;
  const currency = contract.currency || "NGN";
  const title = contract.title || "Contract";
  const isAuto = options.source === "auto";
  const symbol = currency === "NGN" ? "₦" : "$";
  const amountLabel = `${symbol}${payout.toLocaleString()}`;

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
    return {
      ok: false,
      error: "Paystack not configured",
      code: "paystack_config",
    };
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

  const transferRef = `giggy_${isAuto ? "auto" : "rel"}_${contract.id
    .replace(/-/g, "")
    .slice(0, 10)}_${Date.now()}`;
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
      reason: `Giggy contract: ${title}`,
      reference: transferRef,
    }),
  });

  const transferData = await transferRes.json();
  const transferOk = transferRes.ok && transferData?.status;
  const msg = transferData?.message || "Transfer failed";
  const softFail = !transferOk && isSoftTransferFailure(msg);

  if (!transferOk && !softFail) {
    return {
      ok: false,
      error: msg,
      code: "transfer_failed",
    };
  }

  const now = new Date().toISOString();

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
    return {
      ok: false,
      error: "Could not update contract after transfer",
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
      transferRef,
    };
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
      description: isAuto
        ? `Auto-release payout for “${title}” (after ${FEE_PERCENT}% fee)`
        : `Payout for “${title}” (after ${FEE_PERCENT}% fee)`,
      paystack_reference: transferRef,
      metadata: {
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
      description: isAuto
        ? `Platform fee (${FEE_PERCENT}%) on “${title}” (auto-release)`
        : `Platform fee (${FEE_PERCENT}%) on “${title}”`,
      paystack_reference: transferRef,
      metadata: { gross: amount, payout, auto_release: isAuto },
    },
  ]);

  const releaseNote = softFail
    ? "Contract is marked complete. Bank transfer is pending until Paystack allows third-party payouts on this account."
    : isAuto
      ? "The 2-day review window ended with no client action, so payment was released automatically."
      : "Funds are on the way to your payout account (after the platform fee).";

  await notifyServer(supabase, {
    userId: contract.freelancer_id,
    type: "payment_released",
    title: isAuto ? "Payment auto-released" : "Payment released",
    body: isAuto
      ? `Review window ended. Payment for “${title}” was released to you.`
      : softFail
        ? `“${title}” is complete. Payout is pending bank transfer setup.`
        : `Payment for “${title}” was released to you.`,
    data: { contract_id: contract.id, payout, auto_release: isAuto, soft_fail: softFail },
    link: `/contracts/${contract.id}/receipt`,
    emailTemplate: "payment_released",
    emailVars: {
      jobTitle: title,
      amountLabel,
      extraNote: releaseNote,
    },
  });

  if (isAuto) {
    await notifyServer(supabase, {
      userId: contract.client_id,
      type: "general",
      title: "Review window ended",
      body: `Payment for “${title}” was released after the 2-day review window.`,
      data: { contract_id: contract.id, auto_release: true },
      link: `/contracts/${contract.id}`,
    });
  }

  return {
    ok: true,
    fee,
    payout,
    transferOk: !!transferOk,
    softFail: !!softFail,
    transferMessage: softFail ? msg : undefined,
    transferRef,
    transfer: transferData.data || null,
  };
}
