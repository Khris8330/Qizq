import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  ShieldAlert,
  Users,
  Briefcase,
  FileSignature,
  Wallet,
} from "lucide-react";

export default async function AdminHomePage() {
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

  if (!profile?.is_admin) redirect("/dashboard");

  const [
    { count: usersCount },
    { count: jobsOpen },
    { count: contractsActive },
    { count: disputesOpen },
    { data: escrowRows },
  ] = await Promise.all([
    supabase.from("profiles").select("id", { count: "exact", head: true }),
    supabase
      .from("jobs")
      .select("id", { count: "exact", head: true })
      .eq("status", "open"),
    supabase
      .from("contracts")
      .select("id", { count: "exact", head: true })
      .in("status", ["active", "delivered", "in_progress"]),
    supabase
      .from("contracts")
      .select("id", { count: "exact", head: true })
      .eq("status", "disputed"),
    supabase
      .from("contracts")
      .select("amount, currency")
      .eq("payment_status", "escrowed"),
  ]);

  const escrowTotal = (escrowRows || []).reduce(
    (sum, r) => sum + Number(r.amount || 0),
    0
  );

  const cards = [
    {
      href: "/admin/users",
      label: "Users",
      value: usersCount ?? 0,
      icon: Users,
      hint: "Profiles on Giggi",
    },
    {
      href: "/admin/jobs",
      label: "Open jobs",
      value: jobsOpen ?? 0,
      icon: Briefcase,
      hint: "Public listings",
    },
    {
      href: "/admin/contracts",
      label: "Active contracts",
      value: contractsActive ?? 0,
      icon: FileSignature,
      hint: "In progress / delivered",
    },
    {
      href: "/admin/disputes",
      label: "Open disputes",
      value: disputesOpen ?? 0,
      icon: ShieldAlert,
      hint: "Needs review",
    },
  ];

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-brand">
          Admin
        </p>
        <h1 className="text-2xl font-bold text-gray-900">Overview</h1>
        <p className="mt-1 text-gray-500">
          Platform health at a glance. Only admins can see these tools.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {cards.map((c) => (
          <Link
            key={c.href}
            href={c.href}
            className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm transition hover:border-brand/30 hover:shadow-md"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm font-medium text-gray-500">{c.label}</p>
                <p className="mt-1 text-3xl font-bold text-gray-900">{c.value}</p>
                <p className="mt-1 text-xs text-gray-400">{c.hint}</p>
              </div>
              <div className="rounded-lg bg-brand/10 p-2 text-brand">
                <c.icon className="h-5 w-5" />
              </div>
            </div>
          </Link>
        ))}
      </div>

      <div className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-2 text-brand">
          <Wallet className="h-5 w-5" />
          <h2 className="font-semibold text-gray-900">Escrow held</h2>
        </div>
        <p className="mt-2 text-2xl font-bold text-gray-900">
          ₦{escrowTotal.toLocaleString()}
        </p>
        <p className="mt-1 text-sm text-gray-500">
          Sum of contracts with payment status escrowed (approx, NGN-first).
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        <Link
          href="/admin/disputes"
          className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white hover:opacity-90"
        >
          Review disputes
        </Link>
        <Link
          href="/admin/users"
          className="rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
        >
          Manage users
        </Link>
        <Link
          href="/admin/jobs"
          className="rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
        >
          Moderate jobs
        </Link>
      </div>
    </div>
  );
}
