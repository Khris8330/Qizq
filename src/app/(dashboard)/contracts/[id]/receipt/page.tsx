import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ArrowLeft } from "lucide-react";

function money(amount: number, currency: string | null) {
  const symbol = currency === "NGN" || !currency ? "₦" : currency === "USD" ? "$" : "";
  return `${symbol}${Number(amount).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default async function ReceiptPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: contract } = await supabase
    .from("contracts")
    .select(
      "id, title, amount, currency, payment_status, paid_at, released_at, platform_fee_percent, platform_fee_amount, freelancer_payout_amount, paystack_reference, paystack_transfer_reference, client_id, freelancer_id, status, created_at"
    )
    .eq("id", id)
    .maybeSingle();

  if (!contract) notFound();

  if (contract.client_id !== user.id && contract.freelancer_id !== user.id) {
    redirect("/contracts");
  }

  const isClient = contract.client_id === user.id;

  const { data: client } = await supabase
    .from("profiles")
    .select("full_name")
    .eq("id", contract.client_id)
    .maybeSingle();

  const { data: freelancer } = await supabase
    .from("profiles")
    .select("full_name")
    .eq("id", contract.freelancer_id)
    .maybeSingle();

  const amount = Number(contract.amount);
  const fee = Number(contract.platform_fee_amount || amount * 0.1);
  const payout = Number(
    contract.freelancer_payout_amount || amount - fee
  );
  const currency = contract.currency || "NGN";

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <Link
        href={`/contracts/${contract.id}`}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-gray-500 hover:text-brand"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to contract
      </Link>

      <div className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm print:border-0 print:shadow-none">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-brand">
              Giggy receipt
            </p>
            <h1 className="mt-1 text-xl font-bold text-gray-900">
              {contract.title}
            </h1>
          </div>
          <button
            type="button"
            onClick={undefined}
            className="hidden text-sm text-gray-500 print:hidden"
          />
        </div>

        <dl className="mt-6 space-y-3 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-gray-500">Client</dt>
            <dd className="font-medium text-gray-900">
              {client?.full_name || "—"}
            </dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-gray-500">Freelancer</dt>
            <dd className="font-medium text-gray-900">
              {freelancer?.full_name || "—"}
            </dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-gray-500">Contract status</dt>
            <dd className="font-medium capitalize text-gray-900">
              {contract.status}
            </dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-gray-500">Payment status</dt>
            <dd className="font-medium capitalize text-gray-900">
              {contract.payment_status || "unpaid"}
            </dd>
          </div>
          {contract.paid_at && (
            <div className="flex justify-between gap-4">
              <dt className="text-gray-500">Funded at</dt>
              <dd className="font-medium text-gray-900">
                {new Date(contract.paid_at).toLocaleString()}
              </dd>
            </div>
          )}
          {contract.released_at && (
            <div className="flex justify-between gap-4">
              <dt className="text-gray-500">Released at</dt>
              <dd className="font-medium text-gray-900">
                {new Date(contract.released_at).toLocaleString()}
              </dd>
            </div>
          )}
        </dl>

        <div className="mt-6 border-t border-gray-100 pt-4 space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-gray-600">Contract amount</span>
            <span className="font-medium">{money(amount, currency)}</span>
          </div>
          {(contract.payment_status === "released" ||
            contract.platform_fee_amount != null) && (
            <>
              <div className="flex justify-between">
                <span className="text-gray-600">
                  Platform fee ({contract.platform_fee_percent || 10}%)
                </span>
                <span className="font-medium">{money(fee, currency)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Freelancer payout</span>
                <span className="font-medium">{money(payout, currency)}</span>
              </div>
            </>
          )}
          <div className="flex justify-between border-t border-gray-100 pt-3 text-base">
            <span className="font-semibold text-gray-900">
              {isClient ? "You paid" : "You receive"}
            </span>
            <span className="font-bold text-gray-900">
              {isClient ? money(amount, currency) : money(payout, currency)}
            </span>
          </div>
        </div>

        {(contract.paystack_reference ||
          contract.paystack_transfer_reference) && (
          <div className="mt-6 rounded-lg bg-gray-50 px-3 py-2 text-xs text-gray-500">
            {contract.paystack_reference && (
              <p>Pay-in ref: {contract.paystack_reference}</p>
            )}
            {contract.paystack_transfer_reference && (
              <p>Payout ref: {contract.paystack_transfer_reference}</p>
            )}
          </div>
        )}

        <p className="mt-6 text-center text-xs text-gray-400">
          Receipt ID · {contract.id.slice(0, 8).toUpperCase()}
        </p>
      </div>

      <p className="text-center text-sm text-gray-500 print:hidden">
        Use your browser print dialog to save or print this receipt.
      </p>
    </div>
  );
}
