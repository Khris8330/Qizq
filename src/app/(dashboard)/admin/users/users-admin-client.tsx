"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Loader2, Search } from "lucide-react";

type Row = {
  id: string;
  full_name: string | null;
  role: string | null;
  is_admin: boolean | null;
  is_verified: boolean | null;
  average_rating: number;
  jobs_completed: number;
  total_earnings: number;
  created_at: string | null;
  headline: string | null;
};

export function AdminUsersClient({
  users,
  currentUserId,
}: {
  users: Row[];
  currentUserId: string;
}) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return users;
    return users.filter((u) => {
      const blob = `${u.full_name || ""} ${u.role || ""} ${u.headline || ""} ${u.id}`.toLowerCase();
      return blob.includes(needle);
    });
  }, [users, q]);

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
      setMsg("Updated");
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
          return (
            <div
              key={u.id}
              className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <Link
                    href={`/profile/${u.id}`}
                    className="font-semibold text-gray-900 hover:text-brand"
                  >
                    {u.full_name || "Unnamed user"}
                  </Link>
                  <p className="mt-0.5 text-sm text-gray-500">
                    <span className="capitalize">{u.role || "—"}</span>
                    {u.headline ? ` · ${u.headline}` : ""}
                  </p>
                  <p className="mt-1 text-xs text-gray-400">
                    {u.jobs_completed} jobs · ★ {u.average_rating.toFixed(1)} · ₦
                    {u.total_earnings.toLocaleString()}
                    {u.is_admin ? " · Admin" : ""}
                    {u.is_verified ? " · Verified" : ""}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() =>
                      patchUser(u.id, { is_verified: !u.is_verified })
                    }
                  >
                    {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                    {u.is_verified ? "Unverify" : "Verify"}
                  </Button>
                  <Button
                    size="sm"
                    variant={u.is_admin ? "outline" : "default"}
                    disabled={busy || isSelf}
                    title={isSelf ? "Cannot change your own admin flag" : undefined}
                    onClick={() => patchUser(u.id, { is_admin: !u.is_admin })}
                  >
                    {u.is_admin ? "Revoke admin" : "Make admin"}
                  </Button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
