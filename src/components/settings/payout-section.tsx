"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";

/** Common Nigerian banks for Paystack */
const BANKS = [
  { code: "058", name: "Guaranty Trust Bank" },
  { code: "011", name: "First Bank of Nigeria" },
  { code: "033", name: "United Bank For Africa" },
  { code: "057", name: "Zenith Bank" },
  { code: "232", name: "Sterling Bank" },
  { code: "033", name: "UBA" },
  { code: "044", name: "Access Bank" },
  { code: "070", name: "Fidelity Bank" },
  { code: "221", name: "Stanbic IBTC Bank" },
  { code: "032", name: "Union Bank" },
  { code: "215", name: "Unity Bank" },
  { code: "035", name: "Wema Bank" },
  { code: "050", name: "Ecobank Nigeria" },
  { code: "999", name: "Other (enter code in notes later)" },
];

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
  const [accountNumber, setAccountNumber] = useState(initial.account_number || "");
  const [accountName, setAccountName] = useState(initial.account_name || "");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setSaving(true);
    setError(null);
    setMsg(null);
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

    // Clear recipient so it is recreated on next release with new details
    const { error: err } = await supabase
      .from("profiles")
      .update({
        bank_code: bankCode,
        bank_name: bank?.name || null,
        account_number: accountNumber.trim(),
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
    setMsg("Payout details saved.");
  }

  return (
    <div className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
      <h2 className="text-lg font-semibold text-gray-900">Payout bank details</h2>
      <p className="mt-1 text-sm text-gray-500">
        Required to receive released escrow payments (90% of contract amount).
      </p>

      <div className="mt-4 space-y-3">
        <div>
          <label className="text-xs font-medium text-gray-600">Bank</label>
          <select
            value={bankCode}
            onChange={(e) => setBankCode(e.target.value)}
            className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"
          >
            {BANKS.map((b) => (
              <option key={b.code + b.name} value={b.code}>
                {b.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="text-xs font-medium text-gray-600">Account number</label>
          <input
            value={accountNumber}
            onChange={(e) => setAccountNumber(e.target.value)}
            className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"
            placeholder="0123456789"
          />
        </div>
        <div>
          <label className="text-xs font-medium text-gray-600">Account name</label>
          <input
            value={accountName}
            onChange={(e) => setAccountName(e.target.value)}
            className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"
            placeholder="As it appears on your account"
          />
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
        {msg && <p className="text-sm text-emerald-600">{msg}</p>}
        <Button onClick={save} disabled={saving}>
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          Save payout details
        </Button>
      </div>
    </div>
  );
}
