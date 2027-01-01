import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AdminJobsClient } from "./jobs-admin-client";

export default async function AdminJobsPage() {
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

  const { data: jobs } = await supabase
    .from("jobs")
    .select(
      "id, title, status, budget_min, budget_max, budget_type, currency, proposals_count, published_at, created_at, client_id, skills_required"
    )
    .order("created_at", { ascending: false })
    .limit(150);

  const clientIds = Array.from(
    new Set((jobs || []).map((j) => j.client_id).filter(Boolean))
  );
  const { data: people } = clientIds.length
    ? await supabase
        .from("profiles")
        .select("id, full_name")
        .in("id", clientIds)
    : { data: [] };

  const nameMap: Record<string, string> = {};
  (people || []).forEach((p) => {
    nameMap[p.id] = p.full_name || "Client";
  });

  const rows = (jobs || []).map((j) => ({
    ...j,
    budget_min: Number(j.budget_min) || 0,
    budget_max: Number(j.budget_max) || 0,
    proposals_count: Number(j.proposals_count) || 0,
    client_name: nameMap[j.client_id] || "Client",
    skills: (j.skills_required as string[]) || [],
  }));

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-brand">
          Admin
        </p>
        <h1 className="text-2xl font-bold text-gray-900">Jobs</h1>
        <p className="mt-1 text-gray-500">
          Moderate listings. Closing a job hides it from Find work.
        </p>
      </div>
      <AdminJobsClient jobs={rows} />
    </div>
  );
}
