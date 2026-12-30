"use client";

import { useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { notifyUser } from "@/lib/notifications";
import { Button } from "@/components/ui/button";
import { ArrowLeft, CheckCircle2, Loader2 } from "lucide-react";
import {
  uploadAttachmentFile,
  insertAttachmentRow,
  validateAttachmentFile,
} from "@/lib/attachments";

interface Job {
  id: string;
  title: string;
  budget_min: number;
  budget_max: number;
  currency: string;
  budget_type: string;
  client_id?: string;
}

interface Props {
  job: Job;
  userId: string;
  defaultRate: number;
  defaultCurrency: string;
}

export function ApplyClient({ job, userId }: Props) {
  const symbol = job.currency === "NGN" ? "₦" : "$";

  const [bidAmount, setBidAmount] = useState(
    Math.round((job.budget_min + job.budget_max) / 2) || 100
  );
  const [deliveryDays, setDeliveryDays] = useState(14);
  const [coverLetter, setCoverLetter] = useState("");
  const [proposalFiles, setProposalFiles] = useState<File[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    if (coverLetter.trim().length < 50) {
      setError("Please write a cover letter of at least 50 characters.");
      setLoading(false);
      return;
    }

    const supabase = createClient();

    const { data: existing } = await supabase
      .from("proposals")
      .select("id")
      .eq("job_id", job.id)
      .eq("freelancer_id", userId)
      .maybeSingle();

    if (existing) {
      setError("You already submitted a proposal for this job.");
      setLoading(false);
      return;
    }

    const { data: proposal, error: insertError } = await supabase
      .from("proposals")
      .insert({
        job_id: job.id,
        freelancer_id: userId,
        bid_amount: bidAmount,
        currency: job.currency,
        delivery_days: deliveryDays,
        cover_letter: coverLetter.trim(),
        status: "pending",
      })
      .select("id")
      .single();

    if (insertError || !proposal) {
      setError(insertError?.message || "Could not submit proposal");
      setLoading(false);
      return;
    }

    for (const file of proposalFiles) {
      const v = validateAttachmentFile(file);
      if (v) continue;
      const up = await uploadAttachmentFile({
        file,
        kind: "proposal",
        entityId: proposal.id,
        userId,
      });
      if (up.path) {
        await insertAttachmentRow({
          kind: "proposal",
          uploaderId: userId,
          storagePath: up.path,
          fileName: file.name,
          mimeType: file.type,
          sizeBytes: file.size,
          proposalId: proposal.id,
        });
      }
    }

    const { data: jobRow } = await supabase
      .from("jobs")
      .select("proposals_count, client_id, title")
      .eq("id", job.id)
      .single();

    await supabase
      .from("jobs")
      .update({
        proposals_count: (jobRow?.proposals_count || 0) + 1,
        updated_at: new Date().toISOString(),
      })
      .eq("id", job.id);

    const clientId = jobRow?.client_id || job.client_id;
    if (clientId) {
      await notifyUser({
        userId: clientId,
        type: "proposal_received",
        title: "New proposal",
        body: `Someone proposed on “${jobRow?.title || job.title}”.`,
        link: `/jobs/${job.id}`,
        data: { job_id: job.id },
      });
    }

    setSuccess(true);
    setLoading(false);
  }

  if (success) {
    return (
      <div className="mx-auto max-w-lg py-16 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100">
          <CheckCircle2 className="h-8 w-8 text-emerald-600" />
        </div>
        <h1 className="mt-6 text-2xl font-bold text-gray-900">Proposal submitted</h1>
        <p className="mt-2 text-gray-500">
          Your proposal for <span className="font-medium text-gray-700">{job.title}</span> has
          been sent. The client will review it and get back to you.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button asChild>
            <Link href="/proposals">View my proposals</Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href="/jobs">Browse more jobs</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link
        href={`/jobs/${job.id}`}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-gray-500 hover:text-brand"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to job
      </Link>

      <div>
        <h1 className="text-2xl font-bold text-gray-900">Submit a Proposal</h1>
        <p className="mt-1 text-gray-500">{job.title}</p>
      </div>

      <div className="rounded-lg border border-gray-100 bg-gray-50 px-4 py-3 text-sm text-gray-600">
        Client budget: {symbol}
        {job.budget_min.toLocaleString()} – {symbol}
        {job.budget_max.toLocaleString()}
        {job.budget_type === "hourly" ? "/hr" : ""}
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {error && (
          <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600">{error}</div>
        )}

        <section className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-gray-900">Your bid</h2>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-gray-700">
                Bid amount ({job.currency})
              </label>
              <div className="relative mt-1.5">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-gray-400">
                  {symbol}
                </span>
                <input
                  type="number"
                  required
                  min={1}
                  value={bidAmount}
                  onChange={(e) => setBidAmount(Number(e.target.value))}
                  className="block w-full rounded-lg border border-gray-200 py-2.5 pl-8 pr-3.5 text-sm outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/20"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700">
                Delivery time (days)
              </label>
              <input
                type="number"
                required
                min={1}
                max={365}
                value={deliveryDays}
                onChange={(e) => setDeliveryDays(Number(e.target.value))}
                className="mt-1.5 block w-full rounded-lg border border-gray-200 px-3.5 py-2.5 text-sm outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/20"
              />
            </div>
          </div>
        </section>

        <section className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-gray-900">Attachments (optional)</h2>
          <p className="mt-1 text-sm text-gray-500">
            Portfolio samples, PDF proposal, or brief — max 5 files, 10 MB each.
          </p>
          <input
            type="file"
            multiple
            accept=".pdf,.jpg,.jpeg,.png,.webp,.gif,.zip,.doc,.docx,.txt,.xls,.xlsx"
            className="mt-3 block w-full text-sm text-gray-600"
            onChange={(e) => {
              const list = Array.from(e.target.files || []).slice(0, 5);
              setProposalFiles(list);
            }}
          />
          {proposalFiles.length > 0 && (
            <ul className="mt-2 space-y-1 text-xs text-gray-500">
              {proposalFiles.map((f) => (
                <li key={f.name + f.size}>{f.name}</li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-gray-900">Cover letter</h2>
          <p className="mt-1 text-sm text-gray-500">
            Explain why you&apos;re a great fit. Mention relevant experience and your approach.
          </p>
          <textarea
            required
            rows={8}
            value={coverLetter}
            onChange={(e) => setCoverLetter(e.target.value)}
            className="mt-4 block w-full rounded-lg border border-gray-200 px-3.5 py-2.5 text-sm outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/20"
            placeholder="Hi, I&apos;m excited about this project because..."
          />
          <p className="mt-1.5 text-xs text-gray-400">
            {coverLetter.length} characters (minimum 50)
          </p>
        </section>

        <div className="flex justify-end gap-3">
          <Button type="button" variant="outline" asChild>
            <Link href={`/jobs/${job.id}`}>Cancel</Link>
          </Button>
          <Button type="submit" disabled={loading}>
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            Submit Proposal
          </Button>
        </div>
      </form>
    </div>
  );
}
