import { createClient } from "@/lib/supabase/server";
import {
  Briefcase,
  DollarSign,
  Eye,
  Star,
  TrendingUp,
} from "lucide-react";
import Link from "next/link";

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, total_earnings, jobs_completed")
    .eq("id", user!.id)
    .single();

  const firstName = profile?.full_name?.split(" ")[0] || "there";

  // Placeholder metrics (will be replaced with real queries later)
  const metrics = [
    {
      label: "Active Contracts",
      value: "0",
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

  return (
    <div className="space-y-8">
      {/* Welcome */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">
          Welcome back, {firstName} 👋
        </h1>
        <p className="mt-1 text-gray-500">
          Here&apos;s what&apos;s happening with your freelance business today.
        </p>
      </div>

      {/* Metrics */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((m) => (
          <div
            key={m.label}
            className={`rounded-xl border bg-white p-5 shadow-sm ${
              m.highlight ? "border-brand/30 ring-1 ring-brand/10" : "border-gray-100"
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

      {/* Two columns */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Recent Proposals */}
        <div className="rounded-xl border border-gray-100 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
            <h2 className="font-semibold text-gray-900">Recent Proposals</h2>
            <Link href="/proposals" className="text-sm font-medium text-brand hover:underline">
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

        {/* Recommended */}
        <div className="rounded-xl border border-gray-100 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
            <h2 className="font-semibold text-gray-900">Recommended for You</h2>
            <Link href="/jobs" className="text-sm font-medium text-brand hover:underline">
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
      </div>
    </div>
  );
}