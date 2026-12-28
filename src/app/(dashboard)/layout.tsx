import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { Sidebar } from "@/components/dashboard/sidebar";
import { NotificationBell } from "@/components/dashboard/notification-bell";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const meta = user.user_metadata || {};
  const metaRole =
    meta.role === "client" || meta.role === "freelancer"
      ? meta.role
      : null;
  const metaName =
    (typeof meta.full_name === "string" && meta.full_name) ||
    (typeof meta.name === "string" && meta.name) ||
    null;

  let { data: profile } = await supabase
    .from("profiles")
    .select("full_name, headline, avatar_url, is_top_rated, role, is_admin")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile) {
    const role = metaRole || "freelancer";
    await supabase.from("profiles").upsert({
      id: user.id,
      full_name: metaName,
      role,
      updated_at: new Date().toISOString(),
    });
    const res = await supabase
      .from("profiles")
      .select("full_name, headline, avatar_url, is_top_rated, role, is_admin")
      .eq("id", user.id)
      .maybeSingle();
    profile = res.data;
  } else {
    // Profile row is source of truth for role. Only fill missing name from metadata.
    // Do not overwrite a saved role with stale auth metadata.
    const needsName = !profile.full_name && metaName;
    const needsRole =
      !profile.role &&
      (metaRole === "client" || metaRole === "freelancer");

    if (needsName || needsRole) {
      await supabase
        .from("profiles")
        .update({
          ...(needsRole ? { role: metaRole } : {}),
          ...(needsName ? { full_name: metaName } : {}),
          updated_at: new Date().toISOString(),
        })
        .eq("id", user.id);
      const res = await supabase
        .from("profiles")
        .select("full_name, headline, avatar_url, is_top_rated, role, is_admin")
        .eq("id", user.id)
        .maybeSingle();
      profile = res.data;
    }
  }

  const resolvedRole =
    profile?.role === "client" || profile?.role === "freelancer"
      ? profile.role
      : metaRole || "freelancer";

  const sidebarUser = {
    full_name: profile?.full_name || metaName,
    headline: profile?.headline || null,
    avatar_url: profile?.avatar_url || null,
    is_top_rated: profile?.is_top_rated || null,
    role: resolvedRole as string,
    is_admin: profile?.is_admin || false,
  };

  const isClient = sidebarUser.role === "client";

  return (
    <div className="flex h-screen overflow-hidden bg-gray-50">
      <Sidebar user={sidebarUser} />
      <div className="flex flex-1 flex-col overflow-hidden">
        <header className="flex h-16 items-center justify-between border-b border-gray-100 bg-white px-6">
          <div className="relative w-full max-w-md">
            <input
              type="search"
              placeholder={
                isClient
                  ? "Search freelancers or contracts..."
                  : "Search jobs, clients, or skills..."
              }
              className="w-full rounded-lg border border-gray-200 bg-gray-50 py-2 pl-10 pr-4 text-sm outline-none transition focus:border-brand focus:bg-white focus:ring-2 focus:ring-brand/20"
            />
            <svg
              className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
              />
            </svg>
          </div>
          <div className="flex items-center gap-2">
            <NotificationBell />
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-6">{children}</main>
      </div>
    </div>
  );
}
