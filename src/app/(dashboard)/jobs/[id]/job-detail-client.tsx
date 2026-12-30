"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { notifyUser } from "@/lib/notifications";
import { Button } from "@/components/ui/button";
import {
  BadgeCheck,
  Clock,
  Star,
  ArrowLeft,
  Loader2,
  Check,
  X,
  Bookmark,
  Pencil,
} from "lucide-react";

interface Job {
  id: string;
  title: string;
  client_name: string;
  client_rating: number;
  client_jobs: number;
  is_verified: boolean;
  budget_min: number;
  budget_max: number;
  budget_type: "fixed" | "hourly";
  currency: string;
  description: string;
  skills: string[];
  posted_at: string;
  avg_bid: number;
  match_score: number;
  experience_level: string;
  proposals_count: number;
  duration: string;
  client_id: string;
  status: string;
}

interface Proposal {
  id: string;
  bid_amount: number;
  currency: string;
  delivery_days: number | null;
  cover_letter: string | null;
  status: string;
  created_at: string;
  freelancer_id: string;
  profiles: {
    full_name: string | null;
    headline: string | null;
    average_rating: number | null;
  } | null;
}

export function JobDetailClient({
  job,
  isOwner,
  proposals: initialProposals,
}: {
  job: Job;
  isOwner: boolean;
  proposals: Proposal[];
  currentUserId: string | null;
}) {
  const router = useRouter();
  const symbol = job.currency === "NGN" ? "₦" : "$";
  const [proposals, setProposals] = useState(initialProposals);
  const [acting, setActing] = useState<string | null>(null);

  async function updateProposalStatus(
    proposalId: string,
    status: "shortlisted" | "rejected" | "accepted",
    freelancerId: string,
    bidAmount: number,
    currency: string
  ) {
    setActing(proposalId);
    const supabase = createClient();

    const { error } = await supabase
      .from("proposals")
      .update({ status, updated_at: new Date().toISOString() })
      .eq("id", proposalId);

    if (error) {
      alert(error.message);
      setActing(null);
      return;
    }

    if (status === "shortlisted" || status === "rejected") {
      await notifyUser({
        userId: freelancerId,
        type: "proposal_update",
        title: status === "shortlisted" ? "Proposal shortlisted" : "Proposal update",
        body:
          status === "shortlisted"
            ? `Your proposal on “${job.title}” was shortlisted.`
            : `Your proposal on “${job.title}” was not selected.`,
        link: `/jobs/${job.id}`,
        data: { job_id: job.id, proposal_id: proposalId, status },
      });
    }

    if (status === "accepted") {
      const { data: contract, error: cErr } = await supabase
        .from("contracts")
        .insert({
          job_id: job.id,
          client_id: job.client_id,
          freelancer_id: freelancerId,
          proposal_id: proposalId,
          title: job.title,
          description: job.description.slice(0, 500),
          amount: bidAmount,
          currency,
          status: "pending",
          payment_status: "unpaid",
          criteria_status: "draft",
          platform_fee_percent: 10,
          start_date: new Date().toISOString().slice(0, 10),
        })
        .select("id")
        .single();

      if (cErr) {
        alert(cErr.message);
        setActing(null);
        return;
      }

      await supabase
        .from("jobs")
        .update({ status: "in_progress", updated_at: new Date().toISOString() })
        .eq("id", job.id);

      await supabase
        .from("proposals")
        .update({ status: "rejected" })
        .eq("job_id", job.id)
        .neq("id", proposalId)
        .eq("status", "pending");

      if (contract?.id) {
        await notifyUser({
          userId: freelancerId,
          type: "hired",
          title: "You were hired",
          body: `A client hired you for “${job.title}”. Open the contract to set completion criteria.`,
          link: `/contracts/${contract.id}`,
          data: { contract_id: contract.id, job_id: job.id },
          emailTemplate: "hired",
          emailVars: { jobTitle: job.title },
        });
        setActing(null);
        router.push(`/contracts/${contract.id}`);
        return;
      }
    }

    setProposals((prev) =>
      prev.map((p) => {
        if (p.id === proposalId) return { ...p, status };
        if (status === "accepted" && p.status === "pending")
          return { ...p, status: "rejected" };
        return p;
      })
    );
    setActing(null);
    router.refresh();
  }

  const statusColor: Record<string, string> = {
    pending: "bg-amber-50 text-amber-700",
    shortlisted: "bg-sky-50 text-sky-700",
    accepted: "bg-emerald-50 text-emerald-700",
    rejected: "bg-red-50 text-red-600",
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Link
        href="/jobs"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-gray-500 hover:text-brand"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to jobs
      </Link>

      <div className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-bold text-gray-900">{job.title}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-gray-500">
              <span className="font-medium text-gray-700">{job.client_name}</span>
              {job.client_rating > 0 && (
                <span className="inline-flex items-center gap-1">
                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                  {job.client_rating}
                </span>
              )}
              <span>({job.client_jobs} jobs)</span>
              {job.is_verified && (
                <span className="inline-flex items-center gap-0.5 text-brand">
                  <BadgeCheck className="h-4 w-4" />
                  Verified Client
                </span>
              )}
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" />
                Posted {job.posted_at}
              </span>
            </div>
          </div>

          {!isOwner && (
            <div className="flex flex-col items-center">
              <div className="relative flex h-16 w-16 items-center justify-center">
                <svg className="absolute inset-0 -rotate-90" viewBox="0 0 36 36">
                  <circle cx="18" cy="18" r="15.5" fill="none" stroke="#EDE4F7" strokeWidth="3" />
                  <circle
                    cx="18"
                    cy="18"
                    r="15.5"
                    fill="none"
                    stroke="#4A1C8C"
                    strokeWidth="3"
                    strokeDasharray={`${job.match_score * 0.973} 100`}
                    strokeLinecap="round"
                  />
                </svg>
                <span className="text-sm font-bold text-brand">{job.match_score}%</span>
              </div>
              <span className="mt-0.5 text-[10px] font-medium text-gray-400">Match</span>
            </div>
          )}
        </div>

        <div className="mt-6 grid grid-cols-2 gap-4 border-t border-gray-100 pt-5 sm:grid-cols-4">
          <div>
            <p className="text-xs text-gray-500">Budget</p>
            <p className="mt-0.5 font-semibold text-gray-900">
              {symbol}
              {job.budget_min.toLocaleString()} – {symbol}
              {job.budget_max.toLocaleString()}
              {job.budget_type === "hourly" ? "/hr" : ""}
            </p>
          </div>
          <div>
            <p className="text-xs text-gray-500">Experience</p>
            <p className="mt-0.5 font-semibold text-gray-900">{job.experience_level}</p>
          </div>
          <div>
            <p className="text-xs text-gray-500">Duration</p>
            <p className="mt-0.5 font-semibold text-gray-900">{job.duration}</p>
          </div>
          <div>
            <p className="text-xs text-gray-500">Proposals</p>
            <p className="mt-0.5 font-semibold text-gray-900">{job.proposals_count}</p>
          </div>
        </div>

        {!isOwner && job.status === "open" && (
          <div className="mt-6 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link href={`/jobs/${job.id}/apply`}>Submit a Proposal</Link>
            </Button>
            <Button variant="outline" size="lg">
              <Bookmark className="h-4 w-4" />
              Save Job
            </Button>
          </div>
        )}

        {isOwner && (
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <p className="text-sm text-brand">You posted this job</p>
            <Button variant="outline" size="sm" asChild>
              <Link href={`/jobs/${job.id}/edit`}>
                <Pencil className="h-3.5 w-3.5" />
                Edit job
              </Link>
            </Button>
          </div>
        )}
      </div>

      <section className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-gray-900">Job Description</h2>
        <div className="mt-3 whitespace-pre-line text-sm leading-relaxed text-gray-600">
          {job.description}
        </div>
      </section>

      {job.skills.length > 0 && (
        <section className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-gray-900">Skills Required</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {job.skills.map((skill) => (
              <span
                key={skill}
                className="rounded-full border border-brand/20 bg-brand/5 px-3 py-1 text-xs font-medium text-brand"
              >
                {skill}
              </span>
            ))}
          </div>
        </section>
      )}

      {isOwner && (
        <section className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-gray-900">
            Proposals ({proposals.length})
          </h2>

          {proposals.length === 0 ? (
            <p className="mt-3 text-sm text-gray-500">No proposals yet.</p>
          ) : (
            <div className="mt-4 space-y-4">
              {proposals.map((p) => {
                const pSymbol = p.currency === "NGN" ? "₦" : "$";
                return (
                  <div key={p.id} className="rounded-lg border border-gray-100 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <Link
                          href={`/profile/${p.freelancer_id}`}
                          className="font-semibold text-gray-900 hover:text-brand"
                        >
                          {p.profiles?.full_name || "Freelancer"}
                        </Link>
                        {p.profiles?.headline && (
                          <p className="text-sm text-gray-500">{p.profiles.headline}</p>
                        )}
                        <div className="mt-1 flex flex-wrap gap-3 text-sm text-gray-600">
                          <span className="font-medium">
                            {pSymbol}
                            {Number(p.bid_amount).toLocaleString()}
                          </span>
                          {p.delivery_days && <span>{p.delivery_days} days</span>}
                          {p.profiles?.average_rating ? (
                            <span className="inline-flex items-center gap-0.5">
                              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                              {Number(p.profiles.average_rating).toFixed(1)}
                            </span>
                          ) : null}
                        </div>
                      </div>
                      <span
                        className={
                          "rounded-full px-2.5 py-1 text-xs font-semibold capitalize " +
                          (statusColor[p.status] || "bg-gray-100 text-gray-600")
                        }
                      >
                        {p.status}
                      </span>
                    </div>

                    {p.cover_letter && (
                      <p className="mt-3 line-clamp-4 text-sm text-gray-600">{p.cover_letter}</p>
                    )}

                    {(p.status === "pending" || p.status === "shortlisted") && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {p.status === "pending" && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={acting === p.id}
                            onClick={() =>
                              updateProposalStatus(
                                p.id,
                                "shortlisted",
                                p.freelancer_id,
                                Number(p.bid_amount),
                                p.currency
                              )
                            }
                          >
                            <Bookmark className="h-3.5 w-3.5" />
                            Shortlist
                          </Button>
                        )}
                        <Button
                          size="sm"
                          disabled={acting === p.id}
                          onClick={() =>
                            updateProposalStatus(
                              p.id,
                              "accepted",
                              p.freelancer_id,
                              Number(p.bid_amount),
                              p.currency
                            )
                          }
                        >
                          {acting === p.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Check className="h-3.5 w-3.5" />
                          )}
                          Hire
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={acting === p.id}
                          onClick={() =>
                            updateProposalStatus(
                              p.id,
                              "rejected",
                              p.freelancer_id,
                              Number(p.bid_amount),
                              p.currency
                            )
                          }
                        >
                          <X className="h-3.5 w-3.5" />
                          Reject
                        </Button>
                        <Button size="sm" variant="ghost" asChild>
                          <Link href={`/messages?with=${p.freelancer_id}`}>Message</Link>
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {!isOwner && (
        <section className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-gray-900">About the Client</h2>
          <div className="mt-4 flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-brand/10 text-lg font-bold text-brand">
              {job.client_name[0]}
            </div>
            <div>
              <p className="font-medium text-gray-900">{job.client_name}</p>
              <div className="flex items-center gap-2 text-sm text-gray-500">
                {job.client_rating > 0 && (
                  <span className="inline-flex items-center gap-1">
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                    {job.client_rating}
                  </span>
                )}
                <span>{job.client_jobs} jobs posted</span>
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
