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

  const rows = (users || []).map((u) => ({
    ...u,
    average_rating: Number(u.average_rating) || 0,
    jobs_completed: Number(u.jobs_completed) || 0,
    total_earnings: Number(u.total_earnings) || 0,
  }));

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-brand">
          Admin
        </p>
        <h1 className="text-2xl font-bold text-gray-900">Users</h1>
        <p className="mt-1 text-gray-500">
          Search profiles, verify, or grant admin. You cannot remove your own admin flag here.
        </p>
      </div>
      <AdminUsersClient users={rows} currentUserId={user.id} />
    </div>
  );
}
