import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { CreditCard, Receipt } from "lucide-react";

function money(amount: number, currency: string | null) {
  const symbol = currency === "NGN" || !currency ? "₦" : currency === "USD" ? "$" : "";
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
      "id, type, amount, currency, status, description, paystack_reference, created_at, contract_id"
    )
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(50);

  const funded = (txs || []).filter((t) => t.type === "escrow_fund");
  const totalPaid = funded.reduce((s, t) => s + Number(t.amount), 0);

  const { data: inEscrow } = await supabase
    .from("contracts")
    .select("id, title, amount, currency")
    .eq("client_id", user.id)
    .eq("payment_status", "escrowed");

  const escrowTotal = (inEscrow || []).reduce(
    (s, c) => s + Number(c.amount),
    0
  );

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Payments</h1>
        <p className="mt-1 text-gray-500">
          Money you paid into escrow, fees, and receipts.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
            Total paid into escrow
          </p>
          <p className="mt-2 text-2xl font-bold text-gray-900">
            {money(totalPaid, "NGN")}
          </p>
        </div>
        <div className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
            Currently in escrow
          </p>
          <p className="mt-2 text-2xl font-bold text-brand">
            {money(escrowTotal, "NGN")}
          </p>
        </div>
      </div>

      {(inEscrow || []).length > 0 && (
        <section className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-semibold text-gray-900">Active escrow</h2>
          <ul className="mt-3 divide-y divide-gray-50">
            {(inEscrow || []).map((c) => (
              <li
                key={c.id}
                className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
              >
                <Link
                  href={`/contracts/${c.id}`}
                  className="text-sm font-medium text-gray-900 hover:text-brand"
                >
                  {c.title}
                </Link>
                <span className="text-sm font-semibold">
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
            <CreditCard className="mx-auto h-10 w-10 text-gray-300" />
            <p className="mt-3 text-sm text-gray-500">
              No payments yet. When you fund a contract, it will appear here.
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
                  <p className="text-xs text-gray-500">{t.description || "—"}</p>
                  <p className="mt-0.5 text-xs text-gray-400">
                    {t.created_at
                      ? new Date(t.created_at).toLocaleString()
                      : ""}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-sm font-semibold text-gray-900">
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
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
