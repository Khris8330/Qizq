"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { BadgeCheck, Loader2, Search } from "lucide-react";

type Row = {
  id: string;
  full_name: string | null;
  role: string | null;
  is_admin: boolean | null;
  is_verified: boolean | null;
  average_rating: number;
  jobs_completed: number;
  jobs_posted?: number;
  jobs_label?: string;
  total_earnings: number;
  created_at: string | null;
  headline: string | null;
};

type Tab = "all" | "client" | "freelancer";

export function AdminUsersClient({
  users: initialUsers,
  currentUserId,
}: {
  users: Row[];
  currentUserId: string;
}) {
  const router = useRouter();
  const [users, setUsers] = useState(initialUsers);
  const [tab, setTab] = useState<Tab>("all");
  const [q, setQ] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  // Keep in sync when server revalidates
  useMemo(() => {
    setUsers(initialUsers);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialUsers]);

  const counts = useMemo(() => {
    const clients = users.filter((u) => (u.role || "").toLowerCase() === "client")
      .length;
    const freelancers = users.filter(
      (u) => (u.role || "").toLowerCase() === "freelancer"
    ).length;
    return { all: users.length, client: clients, freelancer: freelancers };
  }, [users]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return users.filter((u) => {
      const role = (u.role || "").toLowerCase();
      if (tab === "client" && role !== "client") return false;
      if (tab === "freelancer" && role !== "freelancer") return false;
      if (!needle) return true;
      const blob = `${u.full_name || ""} ${u.role || ""} ${u.headline || ""} ${u.id}`.toLowerCase();
      return blob.includes(needle);
    });
  }, [users, q, tab]);

  async function patchUser(
    id: string,
    body: { is_admin?: boolean; is_verified?: boolean }
  ) {
    setBusyId(id);
    setError(null);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: id, ...body }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Update failed");
        setBusyId(null);
        return;
      }
      // Optimistic + authoritative from API
      setUsers((prev) =>
        prev.map((u) =>
          u.id === id
            ? {
                ...u,
                is_admin:
                  typeof data.is_admin === "boolean"
                    ? data.is_admin
                    : body.is_admin !== undefined
                      ? body.is_admin
                      : u.is_admin,
                is_verified:
                  typeof data.is_verified === "boolean"
                    ? data.is_verified
                    : body.is_verified !== undefined
                      ? body.is_verified
                      : u.is_verified,
              }
            : u
        )
      );
      setMsg(
        typeof body.is_verified === "boolean"
          ? body.is_verified
            ? "Marked verified"
            : "Verification removed"
          : "Updated"
      );
      setBusyId(null);
      router.refresh();
    } catch {
      setError("Network error");
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-4">
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}
      {msg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {msg}
        </div>
      )}

      {/* Role switch */}
      <div className="flex rounded-lg border border-gray-200 bg-gray-50 p-1">
        {(
          [
            { id: "all", label: `All (${counts.all})` },
            { id: "client", label: `Clients (${counts.client})` },
            { id: "freelancer", label: `Freelancers (${counts.freelancer})` },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={cn(
              "flex-1 rounded-md px-3 py-2 text-sm font-medium transition",
              tab === t.id
                ? "bg-white text-brand shadow-sm"
                : "text-gray-600 hover:text-gray-900"
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search by name, role, headline…"
          className="w-full rounded-lg border border-gray-200 bg-white py-2.5 pl-10 pr-4 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
        />
      </div>

      <p className="text-sm text-gray-500">{filtered.length} users</p>

      <div className="space-y-3">
        {filtered.map((u) => {
          const busy = busyId === u.id;
          const isSelf = u.id === currentUserId;
          const verified = Boolean(u.is_verified);
          return (
            <div
              key={u.id}
              className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/profile/${u.id}`}
                      className="font-semibold text-gray-900 hover:text-brand"
                    >
                      {u.full_name || "Unnamed user"}
                    </Link>
                    {verified && (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-brand/10 px-2 py-0.5 text-xs font-semibold text-brand">
                        <BadgeCheck className="h-3.5 w-3.5" />
                        Verified
                      </span>
                    )}
                    {u.is_admin && (
                      <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600">
                        Admin
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-sm text-gray-500">
                    <span className="capitalize">{u.role || "—"}</span>
                    {u.headline ? ` · ${u.headline}` : ""}
                  </p>
                  <p className="mt-1 text-xs text-gray-400">
                    {u.jobs_label ||
                      `${u.jobs_completed} jobs`}{" "}
                    · ★ {u.average_rating.toFixed(1)} · ₦
                    {u.total_earnings.toLocaleString()}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant={verified ? "outline" : "default"}
                    disabled={busy}
                    onClick={() =>
                      patchUser(u.id, { is_verified: !verified })
                    }
                  >
                    {busy ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : null}
                    {verified ? "Remove verification" : "Verify"}
                  </Button>
                  <Button
                    size="sm"
                    variant={u.is_admin ? "outline" : "default"}
                    disabled={busy || isSelf}
                    title={
                      isSelf ? "Cannot change your own admin flag" : undefined
                    }
                    onClick={() => patchUser(u.id, { is_admin: !u.is_admin })}
                  >
                    {u.is_admin ? "Revoke admin" : "Make admin"}
                  </Button>
                </div>
              </div>
            </div>
          );
        })}
        {filtered.length === 0 && (
          <div className="rounded-xl border border-dashed border-gray-200 bg-white p-10 text-center text-sm text-gray-500">
            No users in this view.
          </div>
        )}
      </div>
    </div>
  );
}
