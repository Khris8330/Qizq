import { createClient } from "@/lib/supabase/server";
import {
  Briefcase,
  DollarSign,
  Eye,
  Star,
  TrendingUp,
  FileText,
  Users,
  PlusCircle,
} from "lucide-react";
import Link from "next/link";

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return null;
  }

  const meta = user.user_metadata || {};
  const metaRole =
    meta.role === "client" || meta.role === "freelancer" ? meta.role : null;
  const metaName =
    (typeof meta.full_name === "string" && meta.full_name) ||
    (typeof meta.name === "string" && meta.name) ||
    null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, total_earnings, jobs_completed, role")
    .eq("id", user.id)
    .maybeSingle();

  const role = profile?.role || metaRole || "freelancer";
  const isClient = role === "client";
  const firstName =
    (profile?.full_name || metaName || "there").split(" ")[0] || "there";

  let openJobs = 0;
  let activeContracts = 0;
  let proposalsReceived = 0;

  if (isClient) {
    const { count: jobCount } = await supabase
      .from("jobs")
      .select("id", { count: "exact", head: true })
      .eq("client_id", user.id)
      .eq("status", "open");
    openJobs = jobCount || 0;

    const { count: contractCount } = await supabase
      .from("contracts")
      .select("id", { count: "exact", head: true })
      .eq("client_id", user.id)
      .in("status", ["pending", "active", "delivered"]);
    activeContracts = contractCount || 0;

    const { data: myJobs } = await supabase
      .from("jobs")
      .select("id")
      .eq("client_id", user.id);
    const jobIds = (myJobs || []).map((j) => j.id);
    if (jobIds.length > 0) {
      const { count: propCount } = await supabase
        .from("proposals")
        .select("id", { count: "exact", head: true })
        .in("job_id", jobIds)
        .eq("status", "pending");
      proposalsReceived = propCount || 0;
    }
  } else {
    const { count: contractCount } = await supabase
      .from("contracts")
      .select("id", { count: "exact", head: true })
      .eq("freelancer_id", user.id)
      .in("status", ["pending", "active", "delivered"]);
    activeContracts = contractCount || 0;
  }

  const clientMetrics = [
    {
      label: "Open jobs",
      value: String(openJobs),
      change: openJobs === 0 ? "Post a job to start hiring" : "Active listings",
      icon: Briefcase,
      color: "bg-violet-100 text-violet-600",
    },
    {
      label: "Active contracts",
      value: String(activeContracts),
      change: "In progress or pending",
      icon: FileText,
      color: "bg-emerald-100 text-emerald-600",
    },
    {
      label: "Proposals to review",
      value: String(proposalsReceived),
      change: "Pending applications",
      icon: Users,
      color: "bg-sky-100 text-sky-600",
    },
    {
      label: "Hire faster",
      value: "—",
      change: "Post a job to get matches",
      icon: Star,
      color: "bg-amber-100 text-amber-600",
      highlight: true,
    },
  ];

  const freelancerMetrics = [
    {
      label: "Active contracts",
      value: String(activeContracts),
      change: "Start by applying to jobs",
      icon: Briefcase,
      color: "bg-violet-100 text-violet-600",
    },
    {
      label: "Earnings this month",
      value: `₦${Number(profile?.total_earnings || 0).toLocaleString()}`,
      change: "No earnings yet",
      icon: DollarSign,
      color: "bg-emerald-100 text-emerald-600",
    },
    {
      label: "Profile views",
      value: "0",
      change: "Complete your profile to get noticed",
      icon: Eye,
      color: "bg-sky-100 text-sky-600",
    },
    {
      label: "Match opportunities",
      value: "0",
      change: "Add skills to unlock matches",
      icon: Star,
      color: "bg-amber-100 text-amber-600",
      highlight: true,
    },
  ];

  const metrics = isClient ? clientMetrics : freelancerMetrics;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Welcome back, {firstName} 👋
          </h1>
          <p className="mt-1 text-gray-500">
            {isClient
              ? "Manage your jobs, review proposals, and fund contracts."
              : "Here's what's happening with your freelance business today."}
          </p>
        </div>
        {isClient && (
          <Link
            href="/jobs/new"
            className="inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-brand/90"
          >
            <PlusCircle className="h-4 w-4" />
            Post a job
          </Link>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((m) => (
          <div
            key={m.label}
            className={`rounded-xl border bg-white p-5 shadow-sm ${
              m.highlight
                ? "border-brand/30 ring-1 ring-brand/10"
                : "border-gray-100"
            }`}
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm font-medium text-gray-500">{m.label}</p>
                <p className="mt-2 text-2xl font-bold text-gray-900">{m.value}</p>
              </div>
              <div className={`rounded-lg p-2.5 ${m.color}`}>
                <m.icon className="h-5 w-5" />
              </div>
            </div>
            <p className="mt-3 flex items-center gap-1 text-xs text-gray-400">
              <TrendingUp className="h-3 w-3" />
              {m.change}
            </p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {isClient ? (
          <>
            <div className="rounded-xl border border-gray-100 bg-white shadow-sm">
              <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
                <h2 className="font-semibold text-gray-900">Your jobs</h2>
                <Link
                  href="/jobs"
                  className="text-sm font-medium text-brand hover:underline"
                >
                  View all
                </Link>
              </div>
              <div className="p-8 text-center">
                <p className="text-sm text-gray-500">
                  {openJobs === 0
                    ? "You haven't posted any open jobs yet."
                    : `You have ${openJobs} open job${openJobs === 1 ? "" : "s"}.`}
                </p>
                <Link
                  href="/jobs/new"
                  className="mt-3 inline-block text-sm font-medium text-brand hover:underline"
                >
                  Post a job →
                </Link>
              </div>
            </div>

            <div className="rounded-xl border border-gray-100 bg-white shadow-sm">
              <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
                <h2 className="font-semibold text-gray-900">Contracts</h2>
                <Link
                  href="/contracts"
                  className="text-sm font-medium text-brand hover:underline"
                >
                  View all
                </Link>
              </div>
              <div className="p-8 text-center">
                <p className="text-sm text-gray-500">
                  {activeContracts === 0
                    ? "No active contracts. Hire from proposals on your jobs."
                    : `${activeContracts} active contract${activeContracts === 1 ? "" : "s"}.`}
                </p>
                <Link
                  href="/contracts"
                  className="mt-3 inline-block text-sm font-medium text-brand hover:underline"
                >
                  Go to contracts →
                </Link>
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="rounded-xl border border-gray-100 bg-white shadow-sm">
              <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
                <h2 className="font-semibold text-gray-900">Recent Proposals</h2>
                <Link
                  href="/proposals"
                  className="text-sm font-medium text-brand hover:underline"
                >
                  View all
                </Link>
              </div>
              <div className="p-8 text-center">
                <p className="text-sm text-gray-500">No proposals yet.</p>
                <Link
                  href="/jobs"
                  className="mt-3 inline-block text-sm font-medium text-brand hover:underline"
                >
                  Browse jobs and apply →
                </Link>
              </div>
            </div>

            <div className="rounded-xl border border-gray-100 bg-white shadow-sm">
              <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
                <h2 className="font-semibold text-gray-900">Recommended for You</h2>
                <Link
                  href="/jobs"
                  className="text-sm font-medium text-brand hover:underline"
                >
                  View all jobs →
                </Link>
              </div>
              <div className="p-8 text-center">
                <p className="text-sm text-gray-500">
                  Complete your profile and add skills to receive intelligent matches.
                </p>
                <Link
                  href="/settings"
                  className="mt-3 inline-block text-sm font-medium text-brand hover:underline"
                >
                  Complete profile →
                </Link>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
