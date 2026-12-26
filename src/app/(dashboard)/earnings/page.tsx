import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Receipt, Wallet } from "lucide-react";

function money(amount: number, currency: string | null) {
  const symbol = currency === "NGN" || !currency ? "₦" : currency === "USD" ? "$" : "";
  return `${symbol}${Number(amount).toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

const typeLabel: Record<string, string> = {
  escrow_fund: "Escrow funded",
  payout: "Payout received",
  platform_fee: "Platform fee",
  refund: "Refund",
};

export default async function EarningsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, total_earnings, jobs_completed")
    .eq("id", user.id)
    .maybeSingle();

  const isClient = profile?.role === "client";
  if (isClient) {
    redirect("/payments");
  }

  const { data: txs } = await supabase
    .from("transactions")
    .select(
      "id, type, amount, currency, status, description, paystack_reference, created_at, contract_id"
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

  const totalEarnings = Number(profile?.total_earnings || 0);
  const jobsCompleted = Number(profile?.jobs_completed || 0);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Earnings</h1>
        <p className="mt-1 text-gray-500">
          Payouts from completed contracts and funds currently in escrow.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
            Total earned
          </p>
          <p className="mt-2 text-2xl font-bold text-gray-900">
            {money(totalEarnings, "NGN")}
          </p>
          <p className="mt-1 text-xs text-gray-400">
            After platform fee · {jobsCompleted} job
            {jobsCompleted === 1 ? "" : "s"} completed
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
            Recent payouts
          </p>
          <p className="mt-2 text-2xl font-bold text-gray-900">{txs?.length || 0}</p>
          <p className="mt-1 text-xs text-gray-400">Shown below</p>
        </div>
      </div>

      {(escrowed || []).length > 0 && (
        <section className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-semibold text-gray-900">Funds in escrow</h2>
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
                  <p className="text-xs text-gray-500 capitalize">{c.status}</p>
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
        <h2 className="text-sm font-semibold text-gray-900">Transaction history</h2>
        {!txs || txs.length === 0 ? (
          <div className="mt-6 text-center">
            <Wallet className="mx-auto h-10 w-10 text-gray-300" />
            <p className="mt-3 text-sm text-gray-500">
              No payouts yet. Completed contracts will show here after release.
            </p>
          </div>
        ) : (
          <ul className="mt-3 divide-y divide-gray-50">
            {txs.map((t) => (
              <li
                key={t.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-gray-900">
                    {typeLabel[t.type] || t.type}
                  </p>
                  <p className="text-xs text-gray-500">
                    {t.description || "—"}
                  </p>
                  <p className="mt-0.5 text-xs text-gray-400">
                    {t.created_at
                      ? new Date(t.created_at).toLocaleString()
                      : ""}
                    {t.status === "pending" ? " · Pending transfer" : ""}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-sm font-semibold text-emerald-700">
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
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
