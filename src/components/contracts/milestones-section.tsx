"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Loader2, Plus, Trash2, Check } from "lucide-react";

export type Milestone = {
  id: string;
  contract_id: string;
  title: string;
  amount: number;
  sort_order: number;
  status: string;
  payment_status: string;
  delivery_notes?: string | null;
  review_deadline?: string | null;
};

export function MilestonesSection({
  contractId,
  contractAmount,
  currency,
  criteriaAccepted,
  contractDisputed,
  isClient,
  isFreelancer,
  initialMilestones,
}: {
  contractId: string;
  contractAmount: number;
  currency: string;
  criteriaAccepted: boolean;
  contractDisputed: boolean;
  userId: string;
  isClient: boolean;
  isFreelancer: boolean;
  initialMilestones: Milestone[];
}) {
  const router = useRouter();
  const symbol = currency === "NGN" ? "₦" : currency === "USD" ? "$" : "";
  const [milestones, setMilestones] = useState(initialMilestones);
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const sum = useMemo(
    () => milestones.reduce((s, m) => s + Number(m.amount), 0),
    [milestones]
  );
  const hasMilestones = milestones.length > 0;
  const canEditPlan =
    isClient &&
    milestones.every(
      (m) => m.payment_status === "unpaid" || m.payment_status === "pending"
    );

  // Freelancer only sees milestones after the client has created at least one
  if (isFreelancer && !hasMilestones) {
    return null;
  }

  async function addMilestone() {
    if (!isClient) return;
    const t = title.trim();
    const a = Number(amount);
    if (!t || !a || a <= 0) {
      setError("Enter a title and amount greater than 0");
      return;
    }
    if (milestones.length >= 10) {
      setError("Maximum 10 milestones");
      return;
    }
    setBusy(true);
    setError(null);
    const supabase = createClient();
    const { data, error: err } = await supabase
      .from("contract_milestones")
      .insert({
        contract_id: contractId,
        title: t,
        amount: a,
        sort_order: milestones.length,
        status: "pending",
        payment_status: "unpaid",
      })
      .select()
      .single();
    setBusy(false);
    if (err) {
      setError(
        err.message.includes("relation") || err.code === "42P01"
          ? "Milestones table is missing. Run the SQL migration in Supabase first."
          : err.message
      );
      return;
    }
    setMilestones((prev) => [...prev, data as Milestone]);
    setTitle("");
    setAmount("");
    setMsg("Milestone added");
    router.refresh();
  }

  async function removeMilestone(id: string) {
    if (!isClient) return;
    const m = milestones.find((x) => x.id === id);
    if (!m || m.payment_status !== "unpaid") {
      setError("Only unpaid milestones can be removed");
      return;
    }
    setBusy(true);
    const supabase = createClient();
    const { error: err } = await supabase
      .from("contract_milestones")
      .delete()
      .eq("id", id);
    setBusy(false);
    if (err) {
      setError(err.message);
      return;
    }
    setMilestones((prev) => prev.filter((x) => x.id !== id));
    router.refresh();
  }

  async function fundMilestone(id: string) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/paystack/initialize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contractId, milestoneId: id }),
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

  async function submitMilestone(id: string) {
    setBusy(true);
    setError(null);
    const deadline = new Date();
    deadline.setDate(deadline.getDate() + 2);
    const supabase = createClient();
    const { error: err } = await supabase
      .from("contract_milestones")
      .update({
        status: "delivered",
        delivery_notes: notes[id] || null,
        submitted_at: new Date().toISOString(),
        review_deadline: deadline.toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .eq("payment_status", "escrowed");
    setBusy(false);
    if (err) {
      setError(err.message);
      return;
    }
    setMilestones((prev) =>
      prev.map((m) =>
        m.id === id
          ? {
              ...m,
              status: "delivered",
              delivery_notes: notes[id] || null,
              review_deadline: deadline.toISOString(),
            }
          : m
      )
    );
    setMsg("Milestone submitted for review (2-day window)");
    router.refresh();
  }

  async function releaseMilestone(id: string) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/paystack/release-milestone", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contractId, milestoneId: id }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Release failed");
        setBusy(false);
        return;
      }
      setMsg(
        data.contractCompleted
          ? `Milestone released. All milestones done — contract completed. Payout ${symbol}${Number(data.payout).toLocaleString()}.`
          : `Milestone released. Freelancer receives ${symbol}${Number(data.payout).toLocaleString()} after 10% fee.`
      );
      setMilestones((prev) =>
        prev.map((m) =>
          m.id === id
            ? { ...m, payment_status: "released", status: "completed" }
            : m
        )
      );
      router.refresh();
    } catch {
      setError("Network error");
    }
    setBusy(false);
  }

  return (
    <section className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
      <h2 className="text-lg font-semibold text-gray-900">Milestones</h2>
      <p className="mt-1 text-sm text-gray-500">
        {isClient
          ? `Optional. Split the ${symbol}${contractAmount.toLocaleString()} contract into stages. Fund and release each milestone separately (10% fee on each release). Leave empty to use a single full-contract payment.`
          : "Payment stages set by the client. Fund stages appear when the client funds them."}
      </p>

      {error && (
        <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}
      {msg && (
        <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          {msg}
        </div>
      )}

      <ul className="mt-4 space-y-3">
        {milestones.map((m, i) => (
          <li
            key={m.id}
            className="rounded-lg border border-gray-100 px-4 py-3"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-gray-900">
                  {i + 1}. {m.title}
                </p>
                <p className="mt-0.5 text-sm text-gray-600">
                  {symbol}
                  {Number(m.amount).toLocaleString()}
                </p>
                <div className="mt-1 flex flex-wrap gap-2 text-xs">
                  <span className="rounded-full bg-gray-100 px-2 py-0.5 capitalize">
                    {m.status}
                  </span>
                  <span className="rounded-full bg-brand/10 px-2 py-0.5 font-medium text-brand capitalize">
                    {m.payment_status}
                  </span>
                </div>
                {m.review_deadline && m.status === "delivered" && (
                  <p className="mt-1 text-xs text-amber-700">
                    Review by {new Date(m.review_deadline).toLocaleString()}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {canEditPlan && (
                  <button
                    type="button"
                    onClick={() => removeMilestone(m.id)}
                    className="text-gray-400 hover:text-red-500"
                    title="Remove"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
                {isClient &&
                  criteriaAccepted &&
                  !contractDisputed &&
                  m.payment_status === "unpaid" && (
                    <Button
                      size="sm"
                      onClick={() => fundMilestone(m.id)}
                      disabled={busy}
                    >
                      {busy ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : null}
                      Fund
                    </Button>
                  )}
                {isClient &&
                  m.payment_status === "escrowed" &&
                  m.status === "delivered" &&
                  !contractDisputed && (
                    <Button
                      size="sm"
                      onClick={() => releaseMilestone(m.id)}
                      disabled={busy}
                    >
                      <Check className="h-4 w-4" />
                      Release
                    </Button>
                  )}
              </div>
            </div>

            {isFreelancer &&
              m.payment_status === "escrowed" &&
              m.status !== "delivered" &&
              m.status !== "completed" && (
                <div className="mt-3 border-t border-gray-50 pt-3">
                  <textarea
                    rows={2}
                    placeholder="Delivery notes for this milestone…"
                    value={notes[m.id] || ""}
                    onChange={(e) =>
                      setNotes((prev) => ({ ...prev, [m.id]: e.target.value }))
                    }
                    className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
                  />
                  <Button
                    className="mt-2"
                    size="sm"
                    onClick={() => submitMilestone(m.id)}
                    disabled={busy}
                  >
                    Submit milestone for review
                  </Button>
                </div>
              )}

            {m.delivery_notes && (
              <p className="mt-2 text-xs text-gray-500 whitespace-pre-line">
                {m.delivery_notes}
              </p>
            )}
          </li>
        ))}
      </ul>

      {isClient && milestones.length === 0 && (
        <p className="mt-3 text-sm text-gray-500">
          No milestones yet. Add 2 or more to split payment, or leave empty to
          fund the full contract amount in one payment.
        </p>
      )}

      {hasMilestones && (
        <p
          className={`mt-3 text-sm ${
            Math.abs(sum - contractAmount) < 0.01
              ? "text-emerald-700"
              : "text-amber-700"
          }`}
        >
          Milestone total: {symbol}
          {sum.toLocaleString()} / contract {symbol}
          {contractAmount.toLocaleString()}
          {Math.abs(sum - contractAmount) >= 0.01
            ? " — totals should match the contract amount."
            : " — totals match."}
        </p>
      )}

      {canEditPlan && criteriaAccepted && (
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Milestone title (e.g. Design mockups)"
            className="flex-1 rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
          />
          <input
            type="number"
            min={1}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="Amount"
            className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 sm:w-32"
          />
          <Button type="button" variant="outline" onClick={addMilestone} disabled={busy}>
            <Plus className="h-4 w-4" />
            Add
          </Button>
        </div>
      )}

      {isClient && !criteriaAccepted && (
        <p className="mt-3 text-xs text-gray-400">
          Accept completion criteria before adding or funding milestones.
        </p>
      )}
    </section>
  );
}
