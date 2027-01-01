import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  AlertCircle,
  Building2,
  Receipt,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";

function money(amount: number, currency: string | null) {
  const symbol =
    currency === "NGN" || !currency ? "₦" : currency === "USD" ? "$" : "";
  return `${symbol}${Number(amount).toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

function maskAccount(n: string | null | undefined) {
  const s = (n || "").replace(/\D/g, "");
  if (s.length < 4) return "Not set";
  return `•••• ${s.slice(-4)}`;
}

const typeLabel: Record<string, string> = {
  escrow_fund: "Escrow funded",
  payout: "Payout received",
  platform_fee: "Platform fee",
  refund: "Refund",
};

function statusBadge(status: string | null) {
  const s = (status || "completed").toLowerCase();
  if (s === "pending") {
    return (
      <span className="inline-flex items-center rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800 ring-1 ring-inset ring-amber-200">
        Pending transfer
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

export default async function EarningsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select(
      "role, total_earnings, jobs_completed, bank_code, bank_name, account_number, account_name"
    )
    .eq("id", user.id)
    .maybeSingle();

  const isClient = profile?.role === "client";
  if (isClient) {
    redirect("/payments");
  }

  const bankReady = Boolean(
    profile?.account_number && profile?.bank_code && profile?.account_name
  );

  const { data: txs } = await supabase
    .from("transactions")
    .select(
      "id, type, amount, currency, status, description, paystack_reference, created_at, contract_id, metadata"
    )
    .eq("user_id", user.id)
    .in("type", ["payout", "refund"])
    .order("created_at", { ascending: false })
    .limit(50);

  const { data: escrowed } = await supabase
    .from("contracts")
    .select("id, title, amount, currency, payment_status, status")
    .eq("freelancer_id", user.id)
    .eq("payment_status", "escrowed");

  const pendingEscrow = (escrowed || []).reduce(
    (sum, c) => sum + Number(c.amount),
    0
  );

  const pendingPayouts = (txs || []).filter(
    (t) => t.type === "payout" && t.status === "pending"
  );
  const failedPayouts = (txs || []).filter(
    (t) => t.type === "payout" && t.status === "failed"
  );
  const completedPayouts = (txs || []).filter(
    (t) => t.type === "payout" && t.status === "completed"
  );
  const pendingPayoutTotal = pendingPayouts.reduce(
    (s, t) => s + Number(t.amount),
    0
  );
  const failedPayoutTotal = failedPayouts.reduce(
    (s, t) => s + Number(t.amount),
    0
  );
  const completedPayoutTotal = completedPayouts.reduce(
    (s, t) => s + Number(t.amount),
    0
  );

  const totalEarnings = Number(profile?.total_earnings || 0);
  const jobsCompleted = Number(profile?.jobs_completed || 0);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Earnings</h1>
          <p className="mt-1 text-gray-500">
            Payouts from completed contracts and funds currently in escrow.
          </p>
        </div>
        <Button variant="outline" size="sm" asChild>
          <Link href="/settings">
            <Building2 className="h-4 w-4" />
            Payout settings
          </Link>
        </Button>
      </div>

      {/* Bank status */}
      <div
        className={`rounded-xl border px-4 py-3 text-sm ${
          bankReady
            ? "border-emerald-200 bg-emerald-50 text-emerald-900"
            : "border-amber-200 bg-amber-50 text-amber-950"
        }`}
      >
        {bankReady ? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p>
              <span className="font-semibold">Payout account ready.</span>{" "}
              {profile?.bank_name || "Bank"} · {maskAccount(profile?.account_number)}
              {profile?.account_name ? ` · ${profile.account_name}` : ""}
            </p>
            <Link href="/settings" className="font-medium underline">
              Change
            </Link>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p>
              <span className="font-semibold">Add a bank account</span> so released
              escrow can reach you. Verify the account number in Settings.
            </p>
            <Button size="sm" asChild>
              <Link href="/settings">Add bank</Link>
            </Button>
          </div>
        )}
      </div>

      {(pendingPayouts.length > 0 || failedPayouts.length > 0) && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <div className="flex gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              {pendingPayouts.length > 0 && (
                <p>
                  <span className="font-semibold">
                    {money(pendingPayoutTotal, "NGN")}
                  </span>{" "}
                  in {pendingPayouts.length} pending payout
                  {pendingPayouts.length === 1 ? "" : "s"}. The job is marked
                  complete; the bank transfer is waiting on Paystack (wallet
                  balance, approvals, or business tier).
                </p>
              )}
              {failedPayouts.length > 0 && (
                <p className={pendingPayouts.length > 0 ? "mt-1" : ""}>
                  <span className="font-semibold">
                    {money(failedPayoutTotal, "NGN")}
                  </span>{" "}
                  in {failedPayouts.length} failed payout
                  {failedPayouts.length === 1 ? "" : "s"}. Check your bank
                  details, then contact support with the receipt if it stays
                  unresolved.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
            Total earned
          </p>
          <p className="mt-2 text-2xl font-bold text-gray-900">
            {money(totalEarnings, "NGN")}
          </p>
          <p className="mt-1 text-xs text-gray-400">
            After 10% fee · {jobsCompleted} job
            {jobsCompleted === 1 ? "" : "s"}
          </p>
        </div>
        <div className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
            Paid out
          </p>
          <p className="mt-2 text-2xl font-bold text-emerald-700">
            {money(completedPayoutTotal, "NGN")}
          </p>
          <p className="mt-1 text-xs text-gray-400">
            {completedPayouts.length} completed transfer
            {completedPayouts.length === 1 ? "" : "s"}
          </p>
        </div>
        <div className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
            In escrow
          </p>
          <p className="mt-2 text-2xl font-bold text-brand">
            {money(pendingEscrow, "NGN")}
          </p>
          <p className="mt-1 text-xs text-gray-400">
            {(escrowed || []).length} active contract
            {(escrowed || []).length === 1 ? "" : "s"}
          </p>
        </div>
        <div className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
            Pending transfers
          </p>
          <p className="mt-2 text-2xl font-bold text-amber-700">
            {money(pendingPayoutTotal, "NGN")}
          </p>
          <p className="mt-1 text-xs text-gray-400">
            Waiting on Paystack
          </p>
        </div>
      </div>

      {(escrowed || []).length > 0 && (
        <section className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-semibold text-gray-900">Funds in escrow</h2>
          <p className="mt-1 text-xs text-gray-500">
            Held until the client releases or the 2-day review window ends.
          </p>
          <ul className="mt-3 divide-y divide-gray-50">
            {(escrowed || []).map((c) => (
              <li
                key={c.id}
                className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
              >
                <div className="min-w-0">
                  <Link
                    href={`/contracts/${c.id}`}
                    className="text-sm font-medium text-gray-900 hover:text-brand"
                  >
                    {c.title}
                  </Link>
                  <p className="text-xs capitalize text-gray-500">{c.status}</p>
                </div>
                <span className="text-sm font-semibold text-gray-900">
                  {money(Number(c.amount), c.currency)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
        <h2 className="text-sm font-semibold text-gray-900">
          Transaction history
        </h2>
        {!txs || txs.length === 0 ? (
          <div className="mt-6 text-center">
            <Wallet className="mx-auto h-10 w-10 text-gray-300" />
            <p className="mt-3 text-sm text-gray-500">
              No payouts yet. Completed contracts show here after release.
            </p>
          </div>
        ) : (
          <ul className="mt-3 divide-y divide-gray-50">
            {txs.map((t) => {
              const meta = (t.metadata || {}) as {
                soft_fail?: boolean;
                transfer_message?: string | null;
                auto_release?: boolean;
              };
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
                    <p className="text-xs text-gray-500">
                      {t.description || "—"}
                    </p>
                    <p className="mt-0.5 text-xs text-gray-400">
                      {t.created_at
                        ? new Date(t.created_at).toLocaleString()
                        : ""}
                      {meta.auto_release ? " · Auto-release" : ""}
                    </p>
                    {t.status === "pending" && meta.transfer_message && (
                      <p className="mt-1 text-xs text-amber-700">
                        {meta.transfer_message}
                      </p>
                    )}
                    {t.status === "failed" && meta.transfer_message && (
                      <p className="mt-1 text-xs text-red-600">
                        {meta.transfer_message}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-3">
                    <span
                      className={`text-sm font-semibold ${
                        t.status === "failed"
                          ? "text-red-600"
                          : t.status === "pending"
                            ? "text-amber-700"
                            : "text-emerald-700"
                      }`}
                    >
                      +{money(Number(t.amount), t.currency)}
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
