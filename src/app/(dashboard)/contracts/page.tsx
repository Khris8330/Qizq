import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { FileCheck } from "lucide-react";

export default async function ContractsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: contracts } = await supabase
    .from("contracts")
    .select(
      "id, title, amount, currency, status, payment_status, start_date, due_date, created_at, client_id, freelancer_id, job_id"
    )
    .or(`client_id.eq.${user.id},freelancer_id.eq.${user.id}`)
    .order("created_at", { ascending: false });

  const list = contracts || [];

  const statusColor: Record<string, string> = {
    active: "bg-emerald-50 text-emerald-700",
    completed: "bg-sky-50 text-sky-700",
    cancelled: "bg-gray-100 text-gray-600",
    disputed: "bg-red-50 text-red-600",
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Contracts</h1>
        <p className="mt-1 text-gray-500">
          {list.length === 0
            ? "No active contracts yet."
            : `${list.length} contract${list.length === 1 ? "" : "s"}`}
        </p>
      </div>

      {list.length === 0 ? (
        <div className="rounded-xl border border-dashed border-gray-200 bg-white p-12 text-center">
          <FileCheck className="mx-auto h-10 w-10 text-gray-300" />
          <p className="mt-3 text-sm text-gray-500">
            When a client hires a freelancer, the contract appears here.
          </p>
          <Link
            href="/jobs"
            className="mt-3 inline-block text-sm font-medium text-brand hover:underline"
          >
            Browse jobs &rarr;
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {list.map((c) => {
            const symbol = c.currency === "NGN" ? "NGN " : "$";
            const isClient = c.client_id === user.id;
            const badgeClass =
              statusColor[c.status] || "bg-gray-100 text-gray-600";
            return (
              <div
                key={c.id}
                className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <Link
                      href={c.job_id ? `/jobs/${c.job_id}` : "#"}
                      className="text-base font-semibold text-gray-900 hover:text-brand"
                    >
                      {c.title}
                    </Link>
                    <p className="mt-1 text-sm text-gray-500">
                      You are the {isClient ? "client" : "freelancer"} ·{" "}
                      {symbol}
                      {Number(c.amount).toLocaleString()} · Payment:{" "}
                      {c.payment_status || "pending"}
                    </p>
                    {c.start_date && (
                      <p className="mt-0.5 text-xs text-gray-400">
                        Started {c.start_date}
                      </p>
                    )}
                  </div>
                  <span
                    className={
                      "rounded-full px-2.5 py-1 text-xs font-semibold capitalize " +
                      badgeClass
                    }
                  >
                    {c.status}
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
