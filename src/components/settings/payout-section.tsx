"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { CheckCircle2, Loader2, ShieldCheck } from "lucide-react";

/** Common Nigerian banks (Paystack codes) */
const BANKS = [
  { code: "058", name: "Guaranty Trust Bank (GTBank)" },
  { code: "011", name: "First Bank of Nigeria" },
  { code: "033", name: "United Bank For Africa (UBA)" },
  { code: "057", name: "Zenith Bank" },
  { code: "044", name: "Access Bank" },
  { code: "070", name: "Fidelity Bank" },
  { code: "232", name: "Sterling Bank" },
  { code: "221", name: "Stanbic IBTC Bank" },
  { code: "032", name: "Union Bank" },
  { code: "035", name: "Wema Bank" },
  { code: "050", name: "Ecobank Nigeria" },
  { code: "214", name: "First City Monument Bank (FCMB)" },
  { code: "076", name: "Polaris Bank" },
  { code: "082", name: "Keystone Bank" },
  { code: "301", name: "Jaiz Bank" },
  { code: "101", name: "Providus Bank" },
  { code: "100", name: "Suntrust Bank" },
  { code: "102", name: "Titan Trust Bank" },
  { code: "103", name: "Globus Bank" },
  { code: "068", name: "Standard Chartered Bank" },
  { code: "215", name: "Unity Bank" },
  { code: "999001", name: "OPay" },
  { code: "999004", name: "PalmPay" },
  { code: "50515", name: "Moniepoint MFB" },
  { code: "120001", name: "9Payment Service Bank" },
];

function maskAccount(n: string | null | undefined) {
  const s = (n || "").replace(/\D/g, "");
  if (s.length < 4) return s || "—";
  return `••••${s.slice(-4)}`;
}

export function PayoutSection({
  initial,
}: {
  initial: {
    bank_code: string | null;
    bank_name: string | null;
    account_number: string | null;
    account_name: string | null;
  };
}) {
  const [bankCode, setBankCode] = useState(initial.bank_code || "058");
  const [accountNumber, setAccountNumber] = useState(
    initial.account_number || ""
  );
  const [accountName, setAccountName] = useState(initial.account_name || "");
  const [resolved, setResolved] = useState(Boolean(initial.account_name));
  const [resolving, setResolving] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const hasSaved =
    Boolean(initial.account_number) && Boolean(initial.bank_code);

  async function resolveAccount() {
    setResolving(true);
    setError(null);
    setMsg(null);
    setResolved(false);
    try {
      const res = await fetch("/api/paystack/resolve-account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          account_number: accountNumber,
          bank_code: bankCode,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not verify account");
        setResolving(false);
        return;
      }
      setAccountName(data.account_name || "");
      setAccountNumber(data.account_number || accountNumber);
      setResolved(true);
      setMsg("Account verified with bank records.");
    } catch {
      setError("Network error while verifying account");
    }
    setResolving(false);
  }

  async function save() {
    setSaving(true);
    setError(null);
    setMsg(null);

    const digits = accountNumber.replace(/\D/g, "");
    if (digits.length !== 10) {
      setError("Account number must be exactly 10 digits");
      setSaving(false);
      return;
    }
    if (!accountName.trim()) {
      setError("Verify the account first so the name matches the bank.");
      setSaving(false);
      return;
    }

    const bank = BANKS.find((b) => b.code === bankCode);
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setError("Not signed in");
      setSaving(false);
      return;
    }

    // Clear recipient so next release recreates it with new details
    const { error: err } = await supabase
      .from("profiles")
      .update({
        bank_code: bankCode,
        bank_name: bank?.name || null,
        account_number: digits,
        account_name: accountName.trim(),
        paystack_recipient_code: null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", user.id);

    setSaving(false);
    if (err) {
      setError(err.message);
      return;
    }
    setMsg("Payout details saved. Releases will use this account.");
  }

  return (
    <div className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-gray-900">
            Payout bank details
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            Required to receive released escrow (after the 10% platform fee).
          </p>
        </div>
        {hasSaved && (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800 ring-1 ring-inset ring-emerald-200">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Bank on file · {maskAccount(initial.account_number)}
          </span>
        )}
      </div>

      <div className="mt-4 space-y-3">
        <div>
          <label className="text-xs font-medium text-gray-600">Bank</label>
          <select
            value={bankCode}
            onChange={(e) => {
              setBankCode(e.target.value);
              setResolved(false);
            }}
            className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
          >
            {BANKS.map((b) => (
              <option key={b.code + b.name} value={b.code}>
                {b.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-xs font-medium text-gray-600">
            Account number
          </label>
          <input
            value={accountNumber}
            onChange={(e) => {
              setAccountNumber(e.target.value.replace(/\D/g, "").slice(0, 10));
              setResolved(false);
            }}
            inputMode="numeric"
            maxLength={10}
            className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
            placeholder="0123456789"
          />
          <p className="mt-1 text-xs text-gray-400">10 digits · NUBAN</p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={resolveAccount}
            disabled={resolving || accountNumber.replace(/\D/g, "").length !== 10}
          >
            {resolving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ShieldCheck className="h-4 w-4" />
            )}
            Verify with bank
          </Button>
        </div>

        <div>
          <label className="text-xs font-medium text-gray-600">
            Account name
          </label>
          <input
            value={accountName}
            readOnly
            className="mt-1 w-full rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-700"
            placeholder="Appears after verification"
          />
          {resolved && accountName && (
            <p className="mt-1 text-xs text-emerald-700">
              Matched bank record: {accountName}
            </p>
          )}
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}
        {msg && <p className="text-sm text-emerald-600">{msg}</p>}

        <Button
          type="button"
          onClick={save}
          disabled={saving || !accountName.trim()}
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          Save payout details
        </Button>

        <p className="text-xs text-gray-400">
          Giggi does not store your bank password. Only account details needed
          for Paystack transfers are saved.
        </p>
      </div>
    </div>
  );
}
