import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AlertCircle, CreditCard, Receipt } from "lucide-react";

function money(amount: number, currency: string | null) {
  const symbol =
    currency === "NGN" || !currency ? "₦" : currency === "USD" ? "$" : "";
  return `${symbol}${Number(amount).toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

const typeLabel: Record<string, string> = {
  escrow_fund: "Paid into escrow",
  platform_fee: "Platform fee",
  payout: "Payout",
  refund: "Refund",
};

function statusBadge(status: string | null) {
  const s = (status || "completed").toLowerCase();
  if (s === "pending") {
    return (
      <span className="inline-flex items-center rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800 ring-1 ring-inset ring-amber-200">
        Pending
      </span>
    );
  }
  if (s === "failed") {
    return (
      <span className="inline-flex items-center rounded-full bg-red-50 px-2 py-0.5 text-xs font-medium text-red-700 ring-1 ring-inset ring-red-200">
        Failed
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-inset ring-emerald-200">
      Completed
    </span>
  );
}

function contractStatusBadge(status: string | null) {
  const s = (status || "").toLowerCase();
  if (s === "disputed") {
    return (
      <span className="inline-flex rounded-full bg-red-50 px-2 py-0.5 text-xs font-medium capitalize text-red-700 ring-1 ring-inset ring-red-200">
        {s}
      </span>
    );
  }
  if (s === "delivered" || s === "submitted") {
    return (
      <span className="inline-flex rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium capitalize text-amber-800 ring-1 ring-inset ring-amber-200">
        {s}
      </span>
    );
  }
  return (
    <span className="inline-flex rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium capitalize text-gray-700">
      {s || "active"}
    </span>
  );
}

function nextStepForEscrow(status: string | null) {
  const s = (status || "").toLowerCase();
  if (s === "disputed") return "Respond or wait for admin resolution";
  if (s === "delivered" || s === "submitted")
    return "Review delivery, then release or open a dispute";
  if (s === "active" || s === "in_progress")
    return "Work in progress · release when done";
  return "Open contract for details";
}

export default async function PaymentsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (profile?.role === "freelancer") {
    redirect("/earnings");
  }

  const { data: txs } = await supabase
    .from("transactions")
    .select(
      "id, type, amount, currency, status, description, paystack_reference, created_at, contract_id, metadata"
    )
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(50);

  const funded = (txs || []).filter((t) => t.type === "escrow_fund");
  const fees = (txs || []).filter((t) => t.type === "platform_fee");
  const refunds = (txs || []).filter((t) => t.type === "refund");

  const totalPaid = funded.reduce((s, t) => s + Number(t.amount), 0);
  const totalFees = fees
    .filter((t) => (t.status || "completed") === "completed")
    .reduce((s, t) => s + Number(t.amount), 0);
  const totalRefunds = refunds
    .filter((t) => (t.status || "completed") === "completed")
    .reduce((s, t) => s + Number(t.amount), 0);

  const pendingRefunds = refunds.filter((t) => t.status === "pending");
  const pendingRefundTotal = pendingRefunds.reduce(
    (s, t) => s + Number(t.amount),
    0
  );

  const { data: inEscrow } = await supabase
    .from("contracts")
    .select("id, title, amount, currency, status, payment_status")
    .eq("client_id", user.id)
    .eq("payment_status", "escrowed")
    .order("updated_at", { ascending: false });

  const escrowTotal = (inEscrow || []).reduce(
    (s, c) => s + Number(c.amount),
    0
  );

  // Money that left escrow to freelancers (completed contracts for this client)
  const { data: releasedContracts } = await supabase
    .from("contracts")
    .select("amount, freelancer_payout_amount, platform_fee_amount")
    .eq("client_id", user.id)
    .eq("payment_status", "released");

  const releasedTotal = (releasedContracts || []).reduce((s, c) => {
    const payout = Number(c.freelancer_payout_amount);
    if (payout > 0) return s + payout;
    // Fallback: amount minus fee if payout not stored
    const fee = Number(c.platform_fee_amount) || Number(c.amount) * 0.1;
    return s + Math.max(0, Number(c.amount) - fee);
  }, 0);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Payments</h1>
        <p className="mt-1 text-gray-500">
          Money you paid into escrow, fees, releases, and receipts.
        </p>
      </div>

      {pendingRefunds.length > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <div className="flex gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <p>
              <span className="font-semibold">
                {money(pendingRefundTotal, "NGN")}
              </span>{" "}
              in {pendingRefunds.length} pending refund
              {pendingRefunds.length === 1 ? "" : "s"}. Dispute refunds may need
              manual processing on Paystack before the money returns to your
              account.
            </p>
          </div>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
            Total paid into escrow
          </p>
          <p className="mt-2 text-2xl font-bold text-gray-900">
            {money(totalPaid, "NGN")}
          </p>
          <p className="mt-1 text-xs text-gray-400">
            {funded.length} funding payment{funded.length === 1 ? "" : "s"}
          </p>
        </div>
        <div className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
            Currently in escrow
          </p>
          <p className="mt-2 text-2xl font-bold text-brand">
            {money(escrowTotal, "NGN")}
          </p>
          <p className="mt-1 text-xs text-gray-400">
            {(inEscrow || []).length} active contract
            {(inEscrow || []).length === 1 ? "" : "s"}
          </p>
        </div>
        <div className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
            Released to freelancers
          </p>
          <p className="mt-2 text-2xl font-bold text-emerald-700">
            {money(releasedTotal, "NGN")}
          </p>
          <p className="mt-1 text-xs text-gray-400">
            After platform fee on completed contracts
          </p>
        </div>
        <div className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
            Platform fees
          </p>
          <p className="mt-2 text-2xl font-bold text-gray-900">
            {money(totalFees, "NGN")}
          </p>
          <p className="mt-1 text-xs text-gray-400">
            {totalRefunds > 0
              ? `Refunds received: ${money(totalRefunds, "NGN")}`
              : "10% on released contracts"}
          </p>
        </div>
      </div>

      {(inEscrow || []).length > 0 && (
        <section className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-semibold text-gray-900">Active escrow</h2>
          <p className="mt-1 text-xs text-gray-500">
            Funds held until you release payment or a dispute is resolved.
          </p>
          <ul className="mt-3 divide-y divide-gray-50">
            {(inEscrow || []).map((c) => (
              <li
                key={c.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/contracts/${c.id}`}
                      className="text-sm font-medium text-gray-900 hover:text-brand"
                    >
                      {c.title}
                    </Link>
                    {contractStatusBadge(c.status)}
                  </div>
                  <p className="mt-0.5 text-xs text-gray-500">
                    {nextStepForEscrow(c.status)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-semibold text-gray-900">
                    {money(Number(c.amount), c.currency)}
                  </p>
                  <Link
                    href={`/contracts/${c.id}`}
                    className="text-xs font-medium text-brand hover:underline"
                  >
                    Open contract
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
        <h2 className="text-sm font-semibold text-gray-900">Transaction history</h2>
        {!txs || txs.length === 0 ? (
          <div className="mt-6 text-center">
            <CreditCard className="mx-auto h-10 w-10 text-gray-300" />
            <p className="mt-3 text-sm text-gray-500">
              No payments yet. When you fund a contract, it will appear here.
            </p>
            <Link
              href="/contracts"
              className="mt-2 inline-block text-sm font-medium text-brand hover:underline"
            >
              Go to contracts →
            </Link>
          </div>
        ) : (
          <ul className="mt-3 divide-y divide-gray-50">
            {txs.map((t) => {
              const meta = (t.metadata || {}) as {
                transfer_message?: string | null;
                dispute_resolution?: string;
              };
              const isRefund = t.type === "refund";
              return (
                <li
                  key={t.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-medium text-gray-900">
                        {typeLabel[t.type] || t.type}
                      </p>
                      {statusBadge(t.status)}
                    </div>
                    <p className="text-xs text-gray-500">{t.description || "—"}</p>
                    <p className="mt-0.5 text-xs text-gray-400">
                      {t.created_at
                        ? new Date(t.created_at).toLocaleString()
                        : ""}
                    </p>
                    {(t.status === "pending" || t.status === "failed") &&
                      meta.transfer_message && (
                        <p
                          className={`mt-1 text-xs ${
                            t.status === "failed"
                              ? "text-red-600"
                              : "text-amber-700"
                          }`}
                        >
                          {meta.transfer_message}
                        </p>
                      )}
                  </div>
                  <div className="flex items-center gap-3">
                    <span
                      className={`text-sm font-semibold ${
                        isRefund ? "text-emerald-700" : "text-gray-900"
                      }`}
                    >
                      {isRefund ? "+" : ""}
                      {money(Number(t.amount), t.currency)}
                    </span>
                    {t.contract_id && (
                      <Link
                        href={`/contracts/${t.contract_id}/receipt`}
                        className="inline-flex items-center gap-1 text-xs font-medium text-brand hover:underline"
                      >
                        <Receipt className="h-3.5 w-3.5" />
                        Receipt
                      </Link>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
