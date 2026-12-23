import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { FileText } from "lucide-react";

export default async function ProposalsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: proposals } = await supabase
    .from("proposals")
    .select(
      `
      id,
      bid_amount,
      currency,
      delivery_days,
      cover_letter,
      status,
      created_at,
      job_id,
      jobs (
        id,
        title,
        status
      )
    `
    )
    .eq("freelancer_id", user.id)
    .order("created_at", { ascending: false });

  const list = proposals || [];

  const statusColor: Record<string, string> = {
    pending: "bg-amber-50 text-amber-700",
    shortlisted: "bg-sky-50 text-sky-700",
    accepted: "bg-emerald-50 text-emerald-700",
    rejected: "bg-red-50 text-red-600",
    withdrawn: "bg-gray-100 text-gray-600",
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Proposals</h1>
          <p className="mt-1 text-gray-500">
            {list.length === 0
              ? "You haven’t submitted any proposals yet."
              : `${list.length} proposal${list.length === 1 ? "" : "s"}`}
          </p>
        </div>
        <Link
          href="/jobs"
          className="text-sm font-medium text-brand hover:underline"
        >
          Browse jobs →
        </Link>
      </div>

      {list.length === 0 ? (
        <div className="rounded-xl border border-dashed border-gray-200 bg-white p-12 text-center">
          <FileText className="mx-auto h-10 w-10 text-gray-300" />
          <p className="mt-3 text-sm text-gray-500">No proposals yet.</p>
          <Link
            href="/jobs"
            className="mt-3 inline-block text-sm font-medium text-brand hover:underline"
          >
            Find work and submit your first proposal →
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {list.map((p: {
            id: string;
            bid_amount: number;
            currency: string;
            delivery_days: number | null;
            cover_letter: string | null;
            status: string;
            created_at: string;
            jobs: { id: string; title: string; status: string } | null;
          }) => {
            const symbol = p.currency === "NGN" ? "₦" : "$";
            const job = p.jobs;
            return (
              <div
                key={p.id}
                className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <Link
                      href={job ? `/jobs/${job.id}` : "#"}
                      className="text-base font-semibold text-gray-900 hover:text-brand"
                    >
                      {job?.title || "Job"}
                    </Link>
                    <p className="mt-1 line-clamp-2 text-sm text-gray-500">
                      {p.cover_letter}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-3 text-sm text-gray-500">
                      <span className="font-medium text-gray-700">
                        {symbol}
                        {Number(p.bid_amount).toLocaleString()}
                      </span>
                      {p.delivery_days && <span>{p.delivery_days} days delivery</span>}
                      <span>
                        {new Date(p.created_at).toLocaleDateString(undefined, {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </span>
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${
                      statusColor[p.status] || "bg-gray-100 text-gray-600"
                    }`}
                  >
                    {p.status}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}