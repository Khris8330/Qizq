"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { CreditCard, Receipt } from "lucide-react";

type Tx = {
  id: string;
  type: string;
  amount: number | string;
  currency: string | null;
  status: string | null;
  description: string | null;
  created_at: string | null;
  contract_id: string | null;
  metadata: Record<string, unknown> | null;
};

const typeLabel: Record<string, string> = {
  escrow_fund: "Paid into escrow",
  platform_fee: "Platform fee",
  refund: "Refund",
};

const FILTERS = [
  { id: "all", label: "All" },
  { id: "escrow_fund", label: "Escrow" },
  { id: "platform_fee", label: "Fees" },
  { id: "refund", label: "Refunds" },
] as const;

type FilterId = (typeof FILTERS)[number]["id"];

function money(amount: number, currency: string | null) {
  const symbol =
    currency === "NGN" || !currency ? "₦" : currency === "USD" ? "$" : "";
  return `${symbol}${Number(amount).toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

function statusBadge(status: string | null) {
  const s = (status || "completed").toLowerCase();
  if (s === "pending") {
    return (
      <span className="inline-flex items-center rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800 ring-1 ring-inset ring-amber-200">
        Pending
      </span>
    );
  }
  if (s === "failed") {
    return (
      <span className="inline-flex items-center rounded-full bg-red-50 px-2 py-0.5 text-xs font-medium text-red-700 ring-1 ring-inset ring-red-200">
        Failed
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-inset ring-emerald-200">
      Completed
    </span>
  );
}

function signedAmount(type: string, amount: number, currency: string | null) {
  const abs = money(Math.abs(amount), currency);
  if (type === "refund") {
    return { text: `+${abs}`, className: "text-emerald-700" };
  }
  return { text: `−${abs}`, className: "text-gray-900" };
}

export function PaymentsHistoryClient({ txs }: { txs: Tx[] }) {
  const [filter, setFilter] = useState<FilterId>("all");

  const filtered = useMemo(() => {
    if (filter === "all") return txs;
    return txs.filter((t) => t.type === filter);
  }, [txs, filter]);

  const counts = useMemo(() => {
    return {
      all: txs.length,
      escrow_fund: txs.filter((t) => t.type === "escrow_fund").length,
      platform_fee: txs.filter((t) => t.type === "platform_fee").length,
      refund: txs.filter((t) => t.type === "refund").length,
    };
  }, [txs]);

  return (
    <section className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-sm font-semibold text-gray-900">
          Transaction history
        </h2>
        <div className="flex flex-wrap gap-1 rounded-lg border border-gray-200 bg-gray-50 p-1">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={cn(
                "rounded-md px-2.5 py-1 text-xs font-medium transition",
                filter === f.id
                  ? "bg-white text-brand shadow-sm"
                  : "text-gray-600 hover:text-gray-900"
              )}
            >
              {f.label}
              {` (${counts[f.id]})`}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="mt-6 text-center">
          <CreditCard className="mx-auto h-10 w-10 text-gray-300" />
          <p className="mt-3 text-sm text-gray-500">
            {txs.length === 0
              ? "No payments yet. Fund a contract from Contracts after you hire someone."
              : filter === "refund"
                ? "No refunds yet."
                : filter === "platform_fee"
                  ? "No platform fees yet. Fees appear when you release a payment."
                  : filter === "escrow_fund"
                    ? "No escrow payments yet."
                    : "No transactions in this filter."}
          </p>
          {txs.length === 0 && (
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <Button size="sm" asChild>
                <Link href="/contracts">Go to contracts</Link>
              </Button>
              <Button size="sm" variant="outline" asChild>
                <Link href="/jobs/new">Post a job</Link>
              </Button>
            </div>
          )}
          {txs.length > 0 && filter !== "all" && (
            <button
              type="button"
              onClick={() => setFilter("all")}
              className="mt-3 text-sm font-medium text-brand hover:underline"
            >
              Show all transactions
            </button>
          )}
        </div>
      ) : (
        <ul className="mt-3 divide-y divide-gray-50">
          {filtered.map((t) => {
            const meta = (t.metadata || {}) as {
              transfer_message?: string | null;
            };
            const signed = signedAmount(
              t.type,
              Number(t.amount),
              t.currency
            );
            return (
              <li
                key={t.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-medium text-gray-900">
                      {typeLabel[t.type] || t.type}
                    </p>
                    {statusBadge(t.status)}
                  </div>
                  <p className="text-xs text-gray-500">{t.description || "—"}</p>
                  <p className="mt-0.5 text-xs text-gray-400">
                    {t.created_at
                      ? new Date(t.created_at).toLocaleString()
                      : ""}
                  </p>
                  {(t.status === "pending" || t.status === "failed") &&
                    meta.transfer_message && (
                      <p
                        className={`mt-1 text-xs ${
                          t.status === "failed"
                            ? "text-red-600"
                            : "text-amber-700"
                        }`}
                      >
                        {meta.transfer_message}
                      </p>
                    )}
                </div>
                <div className="flex items-center gap-3">
                  <span className={`text-sm font-semibold ${signed.className}`}>
                    {signed.text}
                  </span>
                  {t.contract_id && (
                    <div className="flex flex-col items-end gap-0.5">
                      <Link
                        href={`/contracts/${t.contract_id}`}
                        className="text-xs font-medium text-gray-600 hover:text-brand hover:underline"
                      >
                        Contract
                      </Link>
                      <Link
                        href={`/contracts/${t.contract_id}/receipt`}
                        className="inline-flex items-center gap-1 text-xs font-medium text-brand hover:underline"
                      >
                        <Receipt className="h-3.5 w-3.5" />
                        Receipt
                      </Link>
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
