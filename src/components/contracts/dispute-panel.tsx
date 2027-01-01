"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { AlertTriangle, Loader2 } from "lucide-react";
import { notifyUser } from "@/lib/notifications";
import { useRouter } from "next/navigation";

export function DisputePanel({
  contract,
  userId,
  isClient,
  onUpdated,
}: {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  contract: Record<string, any>;
  userId: string;
  isClient: boolean;
  onUpdated: (patch: Record<string, unknown>) => void;
}) {
  const router = useRouter();
  const [disputeReason, setDisputeReason] = useState("");
  const [disputeCategory, setDisputeCategory] = useState("work_quality");
  const [disputeResponse, setDisputeResponse] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const canOpen =
    contract.payment_status === "escrowed" &&
    (contract.status === "active" ||
      contract.status === "delivered" ||
      contract.status === "in_progress");

  async function dispute() {
    if (!disputeReason.trim()) {
      setError("Please describe the issue");
      return;
    }
    if (!canOpen) {
      setError("Disputes can only be opened on active escrowed contracts");
      return;
    }
    setBusy(true);
    setError(null);
    const supabase = createClient();
    const now = new Date().toISOString();
    const { error: err } = await supabase
      .from("contracts")
      .update({
        status: "disputed",
        dispute_reason: disputeReason.trim(),
        dispute_category: disputeCategory || "other",
        dispute_opened_by: userId,
        disputed_at: now,
        updated_at: now,
      })
      .eq("id", contract.id);
    setBusy(false);
    if (err) {
      setError(err.message);
      return;
    }
    onUpdated({
      status: "disputed",
      dispute_reason: disputeReason.trim(),
      dispute_category: disputeCategory || "other",
      dispute_opened_by: userId,
      disputed_at: now,
    });
    const otherId = isClient ? contract.freelancer_id : contract.client_id;
    if (otherId) {
      await notifyUser({
        userId: otherId,
        type: "dispute_opened",
        title: "Dispute opened",
        body: `A dispute was opened on "${contract.title}". Funds stay in escrow until resolved.`,
        link: `/contracts/${contract.id}`,
        data: { contract_id: contract.id },
        emailTemplate: "dispute_opened",
        emailVars: { jobTitle: contract.title || "your contract" },
      });
    }
    try {
      const { data: admins } = await supabase
        .from("profiles")
        .select("id")
        .eq("is_admin", true);
      for (const a of admins || []) {
        if (a.id === userId) continue;
        await notifyUser({
          userId: a.id,
          type: "dispute_opened",
          title: "New dispute to review",
          body: `"${contract.title}" was disputed.`,
          link: `/admin/disputes`,
          data: { contract_id: contract.id },
        });
      }
    } catch {
      /* ignore */
    }
    setMsg("Dispute opened. Funds remain in escrow until Giggi reviews the case.");
    router.refresh();
  }

  async function submitDisputeResponse() {
    if (!disputeResponse.trim()) {
      setError("Write a short response for the review team");
      return;
    }
    if (contract.status !== "disputed") {
      setError("No open dispute");
      return;
    }
    if (contract.dispute_opened_by === userId) {
      setError("The other party should respond to your claim");
      return;
    }
    setBusy(true);
    setError(null);
    const supabase = createClient();
    const now = new Date().toISOString();
    const { error: err } = await supabase
      .from("contracts")
      .update({
        dispute_response: disputeResponse.trim(),
        dispute_response_by: userId,
        dispute_response_at: now,
        updated_at: now,
      })
      .eq("id", contract.id);
    setBusy(false);
    if (err) {
      setError(err.message);
      return;
    }
    onUpdated({
      dispute_response: disputeResponse.trim(),
      dispute_response_by: userId,
      dispute_response_at: now,
    });
    const otherId = isClient ? contract.freelancer_id : contract.client_id;
    if (otherId) {
      await notifyUser({
        userId: otherId,
        type: "general",
        title: "Dispute response added",
        body: `The other party responded on "${contract.title}".`,
        link: `/contracts/${contract.id}`,
        data: { contract_id: contract.id },
      });
    }
    setMsg("Your response was saved for the review team.");
    router.refresh();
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

      {canOpen && (
        <section className="rounded-xl border border-amber-200 bg-amber-50/50 p-6 shadow-sm space-y-3">
          <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-amber-600" />
            Open a dispute
          </h2>
          <p className="text-sm text-gray-600">
            Use this if delivery or terms are not met. Escrow stays locked and auto-release pauses until Giggi reviews the case.
          </p>
          <select
            value={disputeCategory}
            onChange={(e) => setDisputeCategory(e.target.value)}
            className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm"
          >
            <option value="work_quality">Work quality</option>
            <option value="incomplete">Incomplete delivery</option>
            <option value="scope">Scope disagreement</option>
            <option value="payment">Payment issue</option>
            <option value="communication">Communication</option>
            <option value="other">Other</option>
          </select>
          <textarea
            value={disputeReason}
            onChange={(e) => setDisputeReason(e.target.value)}
            rows={3}
            placeholder="Describe what was not met. Refer to the agreed criteria if possible."
            className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm"
          />
          <Button variant="outline" onClick={dispute} disabled={busy}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Open dispute
          </Button>
        </section>
      )}

      {contract.status === "disputed" && (
        <section className="rounded-xl border border-red-200 bg-red-50/40 p-6 shadow-sm space-y-4">
          <h2 className="text-lg font-semibold text-gray-900">Dispute in review</h2>
          <p className="text-sm text-gray-600">
            Funds remain in escrow. Giggi will review both sides and either release payment, refund the client, or hold for more information.
          </p>
          {contract.dispute_category && (
            <p className="text-sm">
              <span className="font-medium text-gray-700">Category: </span>
              <span className="capitalize text-gray-800">
                {String(contract.dispute_category).replace(/_/g, " ")}
              </span>
            </p>
          )}
          {contract.dispute_reason && (
            <div className="rounded-lg bg-white border border-red-100 px-3 py-2 text-sm text-gray-800">
              <span className="font-medium">Claim: </span>
              {contract.dispute_reason}
            </div>
          )}
          {contract.dispute_response && (
            <div className="rounded-lg bg-white border border-gray-100 px-3 py-2 text-sm text-gray-800">
              <span className="font-medium">Response: </span>
              {contract.dispute_response}
            </div>
          )}
          {!contract.dispute_response &&
            contract.dispute_opened_by &&
            contract.dispute_opened_by !== userId && (
              <div className="space-y-2 border-t border-red-100 pt-3">
                <p className="text-sm font-medium text-gray-800">
                  Add your response for the review team
                </p>
                <textarea
                  value={disputeResponse}
                  onChange={(e) => setDisputeResponse(e.target.value)}
                  rows={3}
                  placeholder="Explain your side clearly. Reference deliverables or criteria where helpful."
                  className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm"
                />
                <Button onClick={submitDisputeResponse} disabled={busy}>
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  Submit response
                </Button>
              </div>
            )}
          {contract.dispute_resolution === "hold" && contract.admin_notes && (
            <p className="text-sm text-amber-800">
              Review note: {contract.admin_notes}
            </p>
          )}
        </section>
      )}
    </div>
  );
}
