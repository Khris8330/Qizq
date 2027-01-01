import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AlertCircle, Receipt } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PaymentsHistoryClient } from "./payments-history-client";

function money(amount: number, currency: string | null) {
  const symbol =
    currency === "NGN" || !currency ? "₦" : currency === "USD" ? "$" : "";
  return `${symbol}${Number(amount).toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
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

const CLIENT_TX_TYPES = ["escrow_fund", "platform_fee", "refund"] as const;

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
    .in("type", [...CLIENT_TX_TYPES])
    .order("created_at", { ascending: false })
    .limit(80);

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

  const { data: releasedContracts } = await supabase
    .from("contracts")
    .select("id, amount, freelancer_payout_amount, platform_fee_amount")
    .eq("client_id", user.id)
    .eq("payment_status", "released");

  const releasedTotal = (releasedContracts || []).reduce((s, c) => {
    const payout = Number(c.freelancer_payout_amount);
    if (payout > 0) return s + payout;
    const fee = Number(c.platform_fee_amount) || Number(c.amount) * 0.1;
    return s + Math.max(0, Number(c.amount) - fee);
  }, 0);

  const historyRows = (txs || []).map((t) => ({
    ...t,
    metadata: (t.metadata as Record<string, unknown> | null) || null,
  }));

  const noActivity =
    (txs || []).length === 0 &&
    (inEscrow || []).length === 0 &&
    (releasedContracts || []).length === 0;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Payments</h1>
        <p className="mt-1 text-gray-500">
          Money you paid into escrow, fees, releases, and receipts.
        </p>
      </div>

      {noActivity && (
        <div className="rounded-xl border border-dashed border-gray-200 bg-white px-5 py-8 text-center shadow-sm">
          <p className="text-sm font-medium text-gray-900">
            No payment activity yet
          </p>
          <p className="mt-1 text-sm text-gray-500">
            Hire a freelancer, then fund the contract into escrow from the
            contract page. Payments and receipts will show up here.
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <Button size="sm" asChild>
              <Link href="/contracts">Go to contracts</Link>
            </Button>
            <Button size="sm" variant="outline" asChild>
              <Link href="/jobs/new">Post a job</Link>
            </Button>
          </div>
        </div>
      )}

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
                  <div className="mt-0.5 flex flex-col items-end gap-0.5">
                    <Link
                      href={`/contracts/${c.id}`}
                      className="text-xs font-medium text-brand hover:underline"
                    >
                      Open contract
                    </Link>
                    <Link
                      href={`/contracts/${c.id}/receipt`}
                      className="inline-flex items-center gap-1 text-xs font-medium text-gray-500 hover:text-brand hover:underline"
                    >
                      <Receipt className="h-3.5 w-3.5" />
                      Receipt
                    </Link>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <PaymentsHistoryClient txs={historyRows} />
    </div>
  );
}
