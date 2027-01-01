"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";

type Row = {
  id: string;
  title: string;
  amount: number;
  currency: string | null;
  dispute_reason: string | null;
  dispute_category: string | null;
  disputed_at: string | null;
  admin_notes: string | null;
  dispute_response: string | null;
  dispute_response_at: string | null;
  client_name: string;
  freelancer_name: string;
  opened_by_name: string | null;
  response_by_name: string | null;
  payment_status: string | null;
};

const CATEGORY_LABEL: Record<string, string> = {
  work_quality: "Work quality",
  incomplete: "Incomplete delivery",
  scope: "Scope disagreement",
  payment: "Payment issue",
  communication: "Communication",
  other: "Other",
};

export function DisputesAdminClient({ disputes }: { disputes: Row[] }) {
  const router = useRouter();
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  async function resolve(
    contractId: string,
    resolution: "release_to_freelancer" | "refund_to_client" | "hold"
  ) {
    setBusyId(contractId);
    setError(null);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/disputes/resolve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contractId,
          resolution,
          adminNotes: notes[contractId] || "",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed");
        setBusyId(null);
        return;
      }
      setMsg(`Resolved: ${resolution.replace(/_/g, " ")}`);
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

      {disputes.map((d) => {
        const symbol = d.currency === "NGN" || !d.currency ? "₦" : "$";
        const busy = busyId === d.id;
        return (
          <div
            key={d.id}
            className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm space-y-3"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <Link
                  href={`/contracts/${d.id}`}
                  className="font-semibold text-gray-900 hover:text-brand"
                >
                  {d.title}
                </Link>
                <p className="mt-1 text-sm text-gray-500">
                  {d.client_name} → {d.freelancer_name} · {symbol}
                  {d.amount.toLocaleString()} · {d.payment_status}
                </p>
                {d.disputed_at && (
                  <p className="text-xs text-gray-400">
                    Opened {new Date(d.disputed_at).toLocaleString()}
                    {d.opened_by_name ? ` by ${d.opened_by_name}` : ""}
                  </p>
                )}
                {d.dispute_category && (
                  <p className="mt-1 text-xs font-medium text-brand">
                    {CATEGORY_LABEL[d.dispute_category] || d.dispute_category}
                  </p>
                )}
              </div>
            </div>

            {d.dispute_reason && (
              <div className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
                <span className="font-medium">Claim: </span>
                {d.dispute_reason}
              </div>
            )}

            {d.dispute_response && (
              <div className="rounded-lg bg-gray-50 px-3 py-2 text-sm text-gray-800">
                <span className="font-medium">
                  Response{d.response_by_name ? ` (${d.response_by_name})` : ""}:{" "}
                </span>
                {d.dispute_response}
                {d.dispute_response_at && (
                  <span className="mt-1 block text-xs text-gray-400">
                    {new Date(d.dispute_response_at).toLocaleString()}
                  </span>
                )}
              </div>
            )}

            <textarea
              value={notes[d.id] || ""}
              onChange={(e) =>
                setNotes((prev) => ({ ...prev, [d.id]: e.target.value }))
              }
              rows={2}
              placeholder="Admin notes (shared with outcome)"
              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"
            />

            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                disabled={busy}
                onClick={() => resolve(d.id, "release_to_freelancer")}
              >
                {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                Release to freelancer
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() => resolve(d.id, "refund_to_client")}
              >
                Refund client
              </Button>
              <Button
                size="sm"
                variant="ghost"
                disabled={busy}
                onClick={() => resolve(d.id, "hold")}
              >
                Save notes / hold
              </Button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
