import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { DisputesAdminClient } from "./disputes-admin-client";

export default async function AdminDisputesPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("is_admin, full_name")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile?.is_admin) {
    redirect("/dashboard");
  }

  const { data: disputes } = await supabase
    .from("contracts")
    .select(
      "id, title, amount, currency, status, payment_status, dispute_reason, dispute_category, dispute_opened_by, dispute_response, dispute_response_by, dispute_response_at, disputed_at, admin_notes, dispute_resolution, client_id, freelancer_id, created_at"
    )
    .eq("status", "disputed")
    .order("disputed_at", { ascending: false });

  const ids = new Set<string>();
  (disputes || []).forEach((d) => {
    ids.add(d.client_id);
    ids.add(d.freelancer_id);
    if (d.dispute_opened_by) ids.add(d.dispute_opened_by);
    if (d.dispute_response_by) ids.add(d.dispute_response_by);
  });

  const { data: people } = await supabase
    .from("profiles")
    .select("id, full_name")
    .in("id", Array.from(ids).length ? Array.from(ids) : ["00000000-0000-0000-0000-000000000000"]);

  const nameMap: Record<string, string> = {};
  (people || []).forEach((p) => {
    nameMap[p.id] = p.full_name || "User";
  });

  const rows = (disputes || []).map((d) => ({
    ...d,
    amount: Number(d.amount),
    client_name: nameMap[d.client_id] || "Client",
    freelancer_name: nameMap[d.freelancer_id] || "Freelancer",
    opened_by_name: d.dispute_opened_by
      ? nameMap[d.dispute_opened_by] || "User"
      : null,
    response_by_name: d.dispute_response_by
      ? nameMap[d.dispute_response_by] || "User"
      : null,
  }));

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-brand">
          Admin
        </p>
        <h1 className="text-2xl font-bold text-gray-900">Disputes</h1>
        <p className="mt-1 text-gray-500">
          Review open disputes and choose release, refund, or hold. Funds stay in escrow until you decide.
        </p>
      </div>

      {rows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-gray-200 bg-white p-12 text-center">
          <p className="text-sm text-gray-500">No open disputes.</p>
          <Link
            href="/dashboard"
            className="mt-3 inline-block text-sm font-medium text-brand hover:underline"
          >
            Back to dashboard
          </Link>
        </div>
      ) : (
        <DisputesAdminClient disputes={rows} />
      )}
    </div>
  );
}
