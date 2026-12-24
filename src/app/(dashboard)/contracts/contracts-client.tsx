"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { FileCheck, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export type ContractRow = {
  id: string;
  title: string;
  amount: number;
  currency: string | null;
  status: string | null;
  payment_status: string | null;
  start_date: string | null;
  due_date: string | null;
  created_at: string | null;
  client_id: string;
  freelancer_id: string;
  job_id: string | null;
};

const statusColor: Record<string, string> = {
  pending: "bg-amber-50 text-amber-700",
  active: "bg-emerald-50 text-emerald-700",
  delivered: "bg-sky-50 text-sky-700",
  completed: "bg-sky-50 text-sky-700",
  cancelled: "bg-gray-100 text-gray-600",
  disputed: "bg-red-50 text-red-600",
};

const paymentLabel: Record<string, string> = {
  unpaid: "Unpaid",
  escrowed: "In escrow",
  released: "Released",
  refunded: "Refunded",
};

export function ContractsClient({
  contracts,
  userId,
}: {
  contracts: ContractRow[];
  userId: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const paymentResult = searchParams.get("payment");
  const [payingId, setPayingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handlePay(contractId: string) {
    setPayingId(contractId);
    setError(null);

    try {
      const res = await fetch("/api/paystack/initialize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contractId }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Could not start payment");
        setPayingId(null);
        return;
      }

      if (data.authorization_url) {
        window.location.href = data.authorization_url;
        return;
      }

      setError("No payment URL returned");
      setPayingId(null);
    } catch {
      setError("Network error. Please try again.");
      setPayingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Contracts</h1>
        <p className="mt-1 text-gray-500">
          {contracts.length === 0
            ? "No active contracts yet."
            : `${contracts.length} contract${contracts.length === 1 ? "" : "s"}`}
        </p>
      </div>

      {paymentResult === "success" && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          Payment successful. Funds are now held in escrow for this contract.
        </div>
      )}
      {paymentResult === "failed" && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          Payment was not completed. You can try again.
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {contracts.length === 0 ? (
        <div className="rounded-xl border border-dashed border-gray-200 bg-white p-12 text-center">
          <FileCheck className="mx-auto h-10 w-10 text-gray-300" />
          <p className="mt-3 text-sm text-gray-500">
            When a client hires a freelancer, the contract appears here.
          </p>
          <Link
            href="/jobs"
            className="mt-3 inline-block text-sm font-medium text-brand hover:underline"
          >
            Browse jobs →
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {contracts.map((c) => {
            const symbol = c.currency === "NGN" ? "₦" : "$";
            const isClient = c.client_id === userId;
            const badgeClass =
              statusColor[c.status || ""] || "bg-gray-100 text-gray-600";
            const payStatus = c.payment_status || "unpaid";
            const canPay =
              isClient &&
              (payStatus === "unpaid" || payStatus === "pending");

            return (
              <div
                key={c.id}
                className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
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
                      {paymentLabel[payStatus] || payStatus}
                    </p>
                    {c.start_date && (
                      <p className="mt-0.5 text-xs text-gray-400">
                        Started {c.start_date}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-col items-end gap-2">
                    <span
                      className={
                        "rounded-full px-2.5 py-1 text-xs font-semibold capitalize " +
                        badgeClass
                      }
                    >
                      {c.status}
                    </span>

                    {canPay && (
                      <Button
                        size="sm"
                        disabled={payingId === c.id}
                        onClick={() => handlePay(c.id)}
                      >
                        {payingId === c.id ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            Redirecting…
                          </>
                        ) : (
                          `Pay ${symbol}${Number(c.amount).toLocaleString()}`
                        )}
                      </Button>
                    )}

                    {isClient && payStatus === "escrowed" && (
                      <span className="text-xs font-medium text-emerald-600">
                        Funds in escrow
                      </span>
                    )}

                    {!isClient && payStatus === "escrowed" && (
                      <span className="text-xs font-medium text-emerald-600">
                        Client funded · in escrow
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {paymentResult && (
        <button
          type="button"
          className="text-sm text-gray-500 underline"
          onClick={() => router.replace("/contracts")}
        >
          Dismiss message
        </button>
      )}
    </div>
  );
}
