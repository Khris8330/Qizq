"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import {
  ArrowLeft,
  Check,
  Loader2,
  Plus,
  Trash2,
  AlertTriangle,
  Receipt,
} from "lucide-react";
import { FileUploader } from "@/components/attachments/file-uploader";
import type { AttachmentRow } from "@/lib/attachments";
import { notifyUser } from "@/lib/notifications";

type Criterion = {
  id: string;
  contract_id: string;
  description: string;
  sort_order: number;
  freelancer_done: boolean | null;
  freelancer_done_at: string | null;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Contract = Record<string, any>;

export function ContractDetailClient({
  contract: initial,
  criteria: initialCriteria,
  userId,
  otherProfile,
  hideFullPayment = false,
  initialDeliverables = [],
}: {
  contract: Contract;
  criteria: Criterion[];
  userId: string;
  otherProfile: {
    id: string;
    full_name: string | null;
    headline: string | null;
    paystack_recipient_code?: string | null;
    account_number?: string | null;
  } | null;
  hideFullPayment?: boolean;
  initialDeliverables?: AttachmentRow[];
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const paymentResult = searchParams.get("payment");
  const isClient = initial.client_id === userId;
  const isFreelancer = initial.freelancer_id === userId;

  const [contract, setContract] = useState(initial);
  const [criteria, setCriteria] = useState(initialCriteria);
  const [newItem, setNewItem] = useState("");
  const [notes, setNotes] = useState(initial.delivery_notes || "");
  const [deliverables, setDeliverables] = useState<AttachmentRow[]>(initialDeliverables);
  const [disputeReason, setDisputeReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const symbol = contract.currency === "NGN" ? "₦" : "$";
  const amount = Number(contract.amount);

  const allDone = useMemo(
    () => criteria.length >= 3 && criteria.every((c) => c.freelancer_done),
    [criteria]
  );

  const criteriaAccepted =
    contract.criteria_status === "accepted" ||
    (contract.criteria_accepted_by_client && contract.criteria_accepted_by_freelancer);

  async function addCriterion() {
    const text = newItem.trim();
    if (!text) return;
    if (criteria.length >= 7) {
      setError("Maximum 7 criteria");
      return;
    }
    setBusy(true);
    setError(null);
    const supabase = createClient();
    const { data, error: err } = await supabase
      .from("contract_criteria")
      .insert({
        contract_id: contract.id,
        description: text,
        sort_order: criteria.length,
      })
      .select()
      .single();
    setBusy(false);
    if (err) {
      setError(err.message);
      return;
    }
    setCriteria((prev) => [...prev, data]);
    setNewItem("");
  }

  async function removeCriterion(id: string) {
    if (contract.criteria_status !== "draft" && contract.criteria_status !== "proposed") {
      setError("Cannot edit accepted criteria");
      return;
    }
    const supabase = createClient();
    await supabase.from("contract_criteria").delete().eq("id", id);
    setCriteria((prev) => prev.filter((c) => c.id !== id));
  }

  async function proposeCriteria() {
    if (criteria.length < 3) {
      setError("Add at least 3 completion criteria");
      return;
    }
    if (criteria.length > 7) {
      setError("Maximum 7 criteria");
      return;
    }
    setBusy(true);
    setError(null);
    const supabase = createClient();
    const { error: err } = await supabase
      .from("contracts")
      .update({
        criteria_status: "proposed",
        criteria_proposed_at: new Date().toISOString(),
        criteria_accepted_by_client: isClient,
        criteria_accepted_by_freelancer: isFreelancer,
        updated_at: new Date().toISOString(),
      })
      .eq("id", contract.id);
    setBusy(false);
    if (err) {
      setError(err.message);
      return;
    }
    setContract((c) => ({
      ...c,
      criteria_status: "proposed",
      criteria_accepted_by_client: isClient,
      criteria_accepted_by_freelancer: isFreelancer,
    }));
    setMsg("Criteria proposed. Waiting for the other party to accept.");
    router.refresh();
  }

  async function acceptCriteria() {
    setBusy(true);
    setError(null);
    const supabase = createClient();
    const clientOk = isClient ? true : contract.criteria_accepted_by_client;
    const freeOk = isFreelancer ? true : contract.criteria_accepted_by_freelancer;
    const both = clientOk && freeOk;
    const { error: err } = await supabase
      .from("contracts")
      .update({
        criteria_accepted_by_client: clientOk,
        criteria_accepted_by_freelancer: freeOk,
        criteria_status: both ? "accepted" : "proposed",
        criteria_accepted_at: both ? new Date().toISOString() : null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", contract.id);
    setBusy(false);
    if (err) {
      setError(err.message);
      return;
    }
    setContract((c) => ({
      ...c,
      criteria_accepted_by_client: clientOk,
      criteria_accepted_by_freelancer: freeOk,
      criteria_status: both ? "accepted" : "proposed",
    }));
    setMsg(both ? "Criteria accepted by both parties." : "You accepted. Waiting for the other party.");
    router.refresh();
  }

  async function toggleDone(id: string, done: boolean) {
    if (!isFreelancer) return;
    const supabase = createClient();
    await supabase
      .from("contract_criteria")
      .update({
        freelancer_done: done,
        freelancer_done_at: done ? new Date().toISOString() : null,
      })
      .eq("id", id);
    setCriteria((prev) =>
      prev.map((c) =>
        c.id === id
          ? {
              ...c,
              freelancer_done: done,
              freelancer_done_at: done ? new Date().toISOString() : null,
            }
          : c
      )
    );
  }

  async function submitForReview() {
    if (!allDone) {
      setError("Mark all criteria as done before submitting");
      return;
    }
    setBusy(true);
    setError(null);
    const deadline = new Date();
    deadline.setDate(deadline.getDate() + 2);
    const supabase = createClient();
    const { error: err } = await supabase
      .from("contracts")
      .update({
        status: "delivered",
        submitted_at: new Date().toISOString(),
        review_deadline: deadline.toISOString(),
        delivery_notes: notes || null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", contract.id);
    setBusy(false);
    if (err) {
      setError(err.message);
      return;
    }
    setContract((c) => ({
      ...c,
      status: "delivered",
      submitted_at: new Date().toISOString(),
      review_deadline: deadline.toISOString(),
      delivery_notes: notes,
    }));
    if (isFreelancer) {
      await notifyUser({
        userId: contract.client_id,
        type: "submitted_for_review",
        title: "Delivery submitted",
        body: `Delivery was submitted for “${contract.title}”. You have 2 days to review.`,
        link: `/contracts/${contract.id}`,
        data: { contract_id: contract.id },
        emailTemplate: "submitted_for_review",
        emailVars: { jobTitle: contract.title || "your contract" },
      });
    }
    setMsg("Submitted for review. Client has 2 days to respond.");
    router.refresh();
  }

  async function requestChanges() {
    setBusy(true);
    setError(null);
    const supabase = createClient();
    const { error: err } = await supabase
      .from("contracts")
      .update({
        status: "active",
        submitted_at: null,
        review_deadline: null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", contract.id);
    setBusy(false);
    if (err) {
      setError(err.message);
      return;
    }
    setContract((c) => ({
      ...c,
      status: "active",
      submitted_at: null,
      review_deadline: null,
    }));
    setMsg("Returned to freelancer for changes.");
    router.refresh();
  }

  async function dispute() {
    if (!disputeReason.trim()) {
      setError("Please describe what was not met");
      return;
    }
    setBusy(true);
    setError(null);
    const supabase = createClient();
    const { error: err } = await supabase
      .from("contracts")
      .update({
        status: "disputed",
        dispute_reason: disputeReason.trim(),
        disputed_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", contract.id);
    setBusy(false);
    if (err) {
      setError(err.message);
      return;
    }
    setContract((c) => ({
      ...c,
      status: "disputed",
      dispute_reason: disputeReason.trim(),
      disputed_at: new Date().toISOString(),
    }));
    const otherId = isClient ? contract.freelancer_id : contract.client_id;
    if (otherId) {
      await notifyUser({
        userId: otherId,
        type: "dispute_opened",
        title: "Dispute opened",
        body: `A dispute was opened on “${contract.title}”.`,
        link: `/contracts/${contract.id}`,
        data: { contract_id: contract.id },
        emailTemplate: "dispute_opened",
        emailVars: { jobTitle: contract.title || "your contract" },
      });
    }
    setMsg("Dispute opened. Funds remain in escrow until resolved.");
    router.refresh();
  }

  async function payNow() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/paystack/initialize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contractId: contract.id }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Payment init failed");
        setBusy(false);
        return;
      }
      window.location.href = data.authorization_url;
    } catch {
      setError("Network error");
      setBusy(false);
    }
  }

  async function releasePayment() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/paystack/release", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contractId: contract.id }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Release failed");
        setBusy(false);
        return;
      }
      setMsg(
        data.warning
          ? `Released with note: ${data.warning}`
          : `Payment released. Freelancer receives ${symbol}${Number(data.payout).toLocaleString()} (10% platform fee).`
      );
      setContract((c) => ({
        ...c,
        payment_status: "released",
        status: "completed",
        platform_fee_amount: data.fee,
        freelancer_payout_amount: data.payout,
      }));
      router.refresh();
    } catch {
      setError("Network error");
    }
    setBusy(false);
  }

  const canEditCriteria =
    (contract.criteria_status === "draft" || !contract.criteria_status) &&
    (isClient || isFreelancer);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link
        href="/contracts"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-gray-500 hover:text-brand"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to contracts
      </Link>

      <div className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-bold text-gray-900">{contract.title}</h1>
        <p className="mt-1 text-sm text-gray-500">
          {isClient ? "You are the client" : "You are the freelancer"}
          {otherProfile?.full_name ? ` · with ${otherProfile.full_name}` : ""}
        </p>
        <div className="mt-4 flex flex-wrap gap-3 text-sm">
          <span className="rounded-full bg-gray-100 px-2.5 py-1 font-medium capitalize">
            {contract.status}
          </span>
          <span className="rounded-full bg-brand/10 px-2.5 py-1 font-medium text-brand">
            {contract.payment_status || "unpaid"}
          </span>
          <span className="font-semibold text-gray-900">
            {symbol}{amount.toLocaleString()}
          </span>
        </div>
        {contract.review_deadline && contract.status === "delivered" && (
          <p className="mt-2 text-sm text-amber-700">
            Review deadline: {new Date(contract.review_deadline).toLocaleString()}
          </p>
        )}
        {(contract.payment_status === "escrowed" || contract.payment_status === "released") && (
          <Link
            href={`/contracts/${contract.id}/receipt`}
            className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-brand hover:underline"
          >
            <Receipt className="h-4 w-4" />
            View receipt
          </Link>
        )}
        {hideFullPayment && (
          <p className="mt-3 text-sm text-gray-500">
            This contract uses milestones. Fund and release each stage in the Milestones section below.
          </p>
        )}
      </div>

      {paymentResult === "success" && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          Payment successful. Funds are held in escrow until you approve delivery (or the 2-day review window ends).
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
      )}
      {msg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{msg}</div>
      )}

      <section className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-gray-900">Completion criteria ({criteria.length}/7)</h2>
        <p className="mt-1 text-sm text-gray-500">3–7 conditions that must be met for the job to be complete. Both parties must accept.</p>
        <ul className="mt-4 space-y-2">
          {criteria.map((c) => (
            <li key={c.id} className="flex items-start gap-3 rounded-lg border border-gray-100 px-3 py-2">
              {isFreelancer && criteriaAccepted && contract.payment_status === "escrowed" && !hideFullPayment && (
                <input type="checkbox" className="mt-1" checked={!!c.freelancer_done}
                  onChange={(e) => toggleDone(c.id, e.target.checked)}
                  disabled={contract.status === "delivered" || contract.status === "completed"} />
              )}
              <span className="flex-1 text-sm text-gray-800">{c.description}</span>
              {canEditCriteria && (
                <button type="button" onClick={() => removeCriterion(c.id)} className="text-gray-400 hover:text-red-500">
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
              {c.freelancer_done && <Check className="h-4 w-4 text-emerald-600" />}
            </li>
          ))}
        </ul>
        {canEditCriteria && (
          <div className="mt-3 flex gap-2">
            <input value={newItem} onChange={(e) => setNewItem(e.target.value)}
              placeholder="e.g. Mobile responsive layout matches design"
              className="flex-1 rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
              onKeyDown={(e) => e.key === "Enter" && addCriterion()} />
            <Button type="button" variant="outline" onClick={addCriterion} disabled={busy}>
              <Plus className="h-4 w-4" /> Add
            </Button>
          </div>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          {canEditCriteria && criteria.length >= 3 && (
            <Button onClick={proposeCriteria} disabled={busy}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Propose criteria
            </Button>
          )}
          {contract.criteria_status === "proposed" &&
            ((isClient && !contract.criteria_accepted_by_client) ||
              (isFreelancer && !contract.criteria_accepted_by_freelancer)) && (
              <Button onClick={acceptCriteria} disabled={busy}>Accept criteria</Button>
            )}
          {criteriaAccepted && (
            <span className="inline-flex items-center gap-1 text-sm font-medium text-emerald-700">
              <Check className="h-4 w-4" /> Both parties accepted
            </span>
          )}
        </div>
      </section>

      {!hideFullPayment && isClient && criteriaAccepted &&
        (contract.payment_status === "unpaid" || contract.payment_status === "pending") && (
          <section className="rounded-xl border border-brand/20 bg-brand/5 p-6">
            <h2 className="text-lg font-semibold text-gray-900">Fund escrow</h2>
            <p className="mt-1 text-sm text-gray-600">
              Pay {symbol}{amount.toLocaleString()} into escrow before work starts. Released after approval or 2-day review timeout (10% platform fee on release).
            </p>
            <Button className="mt-4" onClick={payNow} disabled={busy}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Pay {symbol}{amount.toLocaleString()}
            </Button>
          </section>
        )}

      {!hideFullPayment && isFreelancer && criteriaAccepted && contract.payment_status === "escrowed" &&
        contract.status !== "delivered" && contract.status !== "completed" && contract.status !== "disputed" && (
          <section className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-semibold text-gray-900">Submit for review</h2>
            <p className="mt-1 text-sm text-gray-500">
              Check off all criteria, attach deliverables, add notes, then submit. Client has 2 days to respond.
            </p>
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3}
              placeholder="Delivery notes, links, how to review…"
              className="mt-3 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20" />
            <div className="mt-3">
              <FileUploader kind="deliverable" entityId={contract.id} userId={userId} contractId={contract.id}
                initialFiles={deliverables} onChange={setDeliverables} label="Deliverable files" maxFiles={8} />
            </div>
            <Button className="mt-3" onClick={submitForReview} disabled={busy || !allDone}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Submit for review
            </Button>
            {!allDone && <p className="mt-2 text-xs text-amber-600">Mark all criteria done first.</p>}
          </section>
        )}

      {!hideFullPayment && isClient && contract.status === "delivered" && contract.payment_status === "escrowed" && (
        <section className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm space-y-4">
          <h2 className="text-lg font-semibold text-gray-900">Review delivery</h2>
          {contract.delivery_notes && (
            <p className="text-sm text-gray-600 whitespace-pre-line">{contract.delivery_notes}</p>
          )}
          {deliverables.length > 0 && (
            <FileUploader kind="deliverable" entityId={contract.id} userId={userId} contractId={contract.id}
              initialFiles={deliverables} readOnly label="Deliverable files" />
          )}
          <div className="flex flex-wrap gap-2">
            <Button onClick={releasePayment} disabled={busy}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
              Approve & release payment
            </Button>
            <Button variant="outline" onClick={requestChanges} disabled={busy}>Request changes</Button>
          </div>
          <div className="border-t border-gray-100 pt-4">
            <p className="text-sm font-medium text-gray-700 flex items-center gap-1">
              <AlertTriangle className="h-4 w-4 text-amber-500" /> Dispute (holds auto-release)
            </p>
            <textarea value={disputeReason} onChange={(e) => setDisputeReason(e.target.value)} rows={2}
              placeholder="Which criteria were not met?"
              className="mt-2 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm" />
            <Button variant="outline" className="mt-2" onClick={dispute} disabled={busy}>Open dispute</Button>
          </div>
        </section>
      )}

      {contract.payment_status === "released" && !hideFullPayment && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          Payment released. See the receipt for fee and payout details.
        </div>
      )}
    </div>
  );
}
