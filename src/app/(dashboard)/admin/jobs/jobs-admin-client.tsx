"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Loader2, Search } from "lucide-react";

type Row = {
  id: string;
  title: string;
  status: string | null;
  budget_min: number;
  budget_max: number;
  budget_type: string | null;
  currency: string | null;
  proposals_count: number;
  published_at: string | null;
  created_at: string | null;
  client_name: string;
  skills: string[];
};

export function AdminJobsClient({ jobs }: { jobs: Row[] }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return jobs.filter((j) => {
      if (status !== "all" && (j.status || "") !== status) return false;
      if (!needle) return true;
      const blob = `${j.title} ${j.client_name} ${j.skills.join(" ")}`.toLowerCase();
      return blob.includes(needle);
    });
  }, [jobs, q, status]);

  async function setJobStatus(jobId: string, next: string) {
    setBusyId(jobId);
    setError(null);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId, status: next }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Update failed");
        setBusyId(null);
        return;
      }
      setMsg(`Job marked ${next}`);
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

      <div className="flex flex-wrap gap-2">
        <div className="relative min-w-[200px] flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search jobs…"
            className="w-full rounded-lg border border-gray-200 bg-white py-2.5 pl-10 pr-4 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
          />
        </div>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm"
        >
          <option value="all">All statuses</option>
          <option value="open">Open</option>
          <option value="closed">Closed</option>
          <option value="draft">Draft</option>
        </select>
      </div>

      <p className="text-sm text-gray-500">{filtered.length} jobs</p>

      <div className="space-y-3">
        {filtered.map((j) => {
          const symbol = j.currency === "NGN" || !j.currency ? "₦" : "$";
          const busy = busyId === j.id;
          return (
            <div
              key={j.id}
              className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <Link
                    href={`/jobs/${j.id}`}
                    className="font-semibold text-gray-900 hover:text-brand"
                  >
                    {j.title}
                  </Link>
                  <p className="mt-0.5 text-sm text-gray-500">
                    {j.client_name} ·{" "}
                    <span className="capitalize">{j.status || "—"}</span> ·{" "}
                    {symbol}
                    {j.budget_min.toLocaleString()}
                    {j.budget_max > j.budget_min
                      ? `–${symbol}${j.budget_max.toLocaleString()}`
                      : ""}{" "}
                    · {j.proposals_count} proposals
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {j.status === "open" ? (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => setJobStatus(j.id, "closed")}
                    >
                      {busy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : null}
                      Close job
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      disabled={busy}
                      onClick={() => setJobStatus(j.id, "open")}
                    >
                      {busy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : null}
                      Reopen
                    </Button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
