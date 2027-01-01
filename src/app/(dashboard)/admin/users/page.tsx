import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AdminUsersClient } from "./users-admin-client";

export default async function AdminUsersPage() {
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

  const { data: users } = await supabase
    .from("profiles")
    .select(
      "id, full_name, role, is_admin, is_verified, average_rating, jobs_completed, total_earnings, created_at, headline"
    )
    .order("created_at", { ascending: false })
    .limit(200);

  const ids = (users || []).map((u) => u.id);

  // Live counts from real tables (not only cached profile counters)
  const [{ data: jobRows }, { data: completedContracts }] = await Promise.all([
    ids.length
      ? supabase.from("jobs").select("client_id").in("client_id", ids)
      : Promise.resolve({ data: [] as { client_id: string }[] }),
    ids.length
      ? supabase
          .from("contracts")
          .select("freelancer_id, status")
          .in("freelancer_id", ids)
          .eq("status", "completed")
      : Promise.resolve({ data: [] as { freelancer_id: string; status: string }[] }),
  ]);

  const jobsPosted: Record<string, number> = {};
  (jobRows || []).forEach((j) => {
    if (!j.client_id) return;
    jobsPosted[j.client_id] = (jobsPosted[j.client_id] || 0) + 1;
  });

  const jobsDone: Record<string, number> = {};
  (completedContracts || []).forEach((c) => {
    if (!c.freelancer_id) return;
    jobsDone[c.freelancer_id] = (jobsDone[c.freelancer_id] || 0) + 1;
  });

  const rows = (users || []).map((u) => {
    const role = (u.role || "").toLowerCase();
    const posted = jobsPosted[u.id] || 0;
    const completed =
      jobsDone[u.id] || Number(u.jobs_completed) || 0;
    return {
      ...u,
      is_verified: Boolean(u.is_verified),
      is_admin: Boolean(u.is_admin),
      average_rating: Number(u.average_rating) || 0,
      jobs_completed: completed,
      jobs_posted: posted,
      total_earnings: Number(u.total_earnings) || 0,
      // Role-aware display count
      jobs_label:
        role === "client"
          ? `${posted} job${posted === 1 ? "" : "s"} posted`
          : `${completed} job${completed === 1 ? "" : "s"} completed`,
    };
  });

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-brand">
          Admin
        </p>
        <h1 className="text-2xl font-bold text-gray-900">Users</h1>
        <p className="mt-1 text-gray-500">
          Switch between clients and freelancers. Verify accounts or grant admin.
        </p>
      </div>
      <AdminUsersClient users={rows} currentUserId={user.id} />
    </div>
  );
}
