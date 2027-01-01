"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Logo } from "@/components/logo";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  Briefcase,
  FileText,
  FileSignature,
  MessageSquare,
  Wallet,
  CreditCard,
  Settings,
  LogOut,
  PlusCircle,
  Search,
  ShieldAlert,
  Package,
  Shield,
  Users,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Role = "client" | "freelancer" | string | null | undefined;

const freelancerNav = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/jobs", label: "Find work", icon: Search },
  { href: "/gigs", label: "My gigs", icon: Package },
  { href: "/proposals", label: "Proposals", icon: FileText },
  { href: "/contracts", label: "Contracts", icon: FileSignature },
  { href: "/messages", label: "Messages", icon: MessageSquare },
  { href: "/earnings", label: "Earnings", icon: Wallet },
  { href: "/settings", label: "Settings", icon: Settings },
];

const clientNav = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/jobs/new", label: "Post a job", icon: PlusCircle },
  { href: "/jobs", label: "My jobs", icon: Briefcase },
  { href: "/gigs", label: "Browse gigs", icon: Package },
  { href: "/contracts", label: "Contracts", icon: FileSignature },
  { href: "/messages", label: "Messages", icon: MessageSquare },
  { href: "/payments", label: "Payments", icon: CreditCard },
  { href: "/settings", label: "Settings", icon: Settings },
];

const adminNav = [
  { href: "/admin", label: "Admin home", icon: Shield },
  { href: "/admin/disputes", label: "Disputes", icon: ShieldAlert },
  { href: "/admin/users", label: "Users", icon: Users },
  { href: "/admin/jobs", label: "Jobs", icon: Briefcase },
  { href: "/admin/contracts", label: "All contracts", icon: FileSignature },
];

interface SidebarProps {
  user?: {
    full_name?: string | null;
    headline?: string | null;
    avatar_url?: string | null;
    is_top_rated?: boolean | null;
    role?: Role;
    is_admin?: boolean | null;
  } | null;
}

export function Sidebar({ user }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const isClient = user?.role === "client";
  const navItems = [
    ...(isClient ? clientNav : freelancerNav),
    ...(user?.is_admin ? adminNav : []),
  ];

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/");
    router.refresh();
  }

  return (
    <aside className="flex h-screen w-64 flex-col border-r border-gray-100 bg-white">
      <div className="flex h-16 items-center px-6">
        <Logo size="sm" />
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {user?.is_admin && (
          <p className="px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wide text-gray-400">
            Workspace
          </p>
        )}
        {(isClient ? clientNav : freelancerNav).map((item) => {
          const isActive =
            item.href === "/jobs"
              ? pathname === "/jobs" ||
                (pathname.startsWith("/jobs/") &&
                  !pathname.startsWith("/jobs/new"))
              : item.href === "/gigs"
                ? pathname === "/gigs" || pathname.startsWith("/gigs/")
                : pathname === item.href || pathname.startsWith(item.href + "/");
          return (
            <Link
              key={item.href + item.label}
              href={item.href}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition",
                isActive
                  ? "bg-brand/10 text-brand"
                  : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
              )}
            >
              <item.icon className="h-5 w-5" />
              <span className="flex-1">{item.label}</span>
            </Link>
          );
        })}

        {user?.is_admin && (
          <>
            <p className="px-3 pb-1 pt-4 text-[10px] font-semibold uppercase tracking-wide text-gray-400">
              Admin
            </p>
            {adminNav.map((item) => {
              const isActive =
                item.href === "/admin"
                  ? pathname === "/admin"
                  : pathname === item.href ||
                    pathname.startsWith(item.href + "/");
              return (
                <Link
                  key={item.href + item.label}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition",
                    isActive
                      ? "bg-brand/10 text-brand"
                      : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
                  )}
                >
                  <item.icon className="h-5 w-5" />
                  <span className="flex-1">{item.label}</span>
                </Link>
              );
            })}
          </>
        )}
      </nav>

      <div className="border-t border-gray-100 p-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-brand/10 text-sm font-semibold text-brand">
            {user?.full_name?.[0]?.toUpperCase() || "U"}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-gray-900">
              {user?.full_name || "User"}
            </p>
            <p className="truncate text-xs text-gray-500">
              {isClient ? "Client" : "Freelancer"}
              {user?.headline && !isClient ? ` · ${user.headline}` : ""}
              {user?.is_admin ? " · Admin" : ""}
            </p>
          </div>
        </div>
        {user?.is_top_rated && !isClient && (
          <div className="mt-2 flex items-center gap-1.5 text-xs font-medium text-brand">
            <span className="text-yellow-500">★</span> Top Rated
          </div>
        )}
        <button
          onClick={handleSignOut}
          className="mt-3 flex w-full items-center gap-2 rounded-lg px-2 py-2 text-sm text-gray-500 transition hover:bg-gray-50 hover:text-gray-700"
        >
          <LogOut className="h-4 w-4" />
          Sign out
        </button>
      </div>
    </aside>
  );
}
