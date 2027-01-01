import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export default async function AdminContractsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("is_admin")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile?.is_admin) redirect("/dashboard");

  const { data: contracts } = await supabase
    .from("contracts")
    .select(
      "id, title, status, payment_status, amount, currency, client_id, freelancer_id, disputed_at, created_at, completed_at"
    )
    .order("created_at", { ascending: false })
    .limit(150);

  const ids = new Set<string>();
  (contracts || []).forEach((c) => {
    if (c.client_id) ids.add(c.client_id);
    if (c.freelancer_id) ids.add(c.freelancer_id);
  });

  const { data: people } = ids.size
    ? await supabase
        .from("profiles")
        .select("id, full_name")
        .in("id", Array.from(ids))
    : { data: [] };

  const nameMap: Record<string, string> = {};
  (people || []).forEach((p) => {
    nameMap[p.id] = p.full_name || "User";
  });

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-brand">
          Admin
        </p>
        <h1 className="text-2xl font-bold text-gray-900">Contracts</h1>
        <p className="mt-1 text-gray-500">
          Recent contracts across the platform. Open a row for full detail or use Disputes for contested ones.
        </p>
      </div>

      <div className="space-y-3">
        {(contracts || []).length === 0 && (
          <div className="rounded-xl border border-dashed border-gray-200 bg-white p-10 text-center text-sm text-gray-500">
            No contracts yet.
          </div>
        )}
        {(contracts || []).map((c) => {
          const symbol = c.currency === "NGN" || !c.currency ? "₦" : "$";
          return (
            <Link
              key={c.id}
              href={`/contracts/${c.id}`}
              className="block rounded-xl border border-gray-100 bg-white p-4 shadow-sm transition hover:border-brand/30"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-semibold text-gray-900">{c.title}</p>
                  <p className="mt-0.5 text-sm text-gray-500">
                    {nameMap[c.client_id] || "Client"} →{" "}
                    {nameMap[c.freelancer_id] || "Freelancer"}
                  </p>
                </div>
                <div className="text-right text-sm">
                  <p className="font-medium text-gray-900">
                    {symbol}
                    {Number(c.amount || 0).toLocaleString()}
                  </p>
                  <p className="capitalize text-gray-500">
                    {c.status} · {c.payment_status || "unpaid"}
                  </p>
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
