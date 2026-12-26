"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";

type GigFields = {
  title: string;
  description: string;
  price: number;
  currency: string;
  delivery_days: number;
  revisions: number;
  tags: string[];
  status: string;
};

export function GigForm({
  mode,
  gigId,
  initial,
}: {
  mode: "create" | "edit";
  gigId?: string;
  initial?: GigFields;
}) {
  const router = useRouter();
  const [title, setTitle] = useState(initial?.title || "");
  const [description, setDescription] = useState(initial?.description || "");
  const [price, setPrice] = useState(initial?.price || 25000);
  const [currency, setCurrency] = useState(initial?.currency || "NGN");
  const [deliveryDays, setDeliveryDays] = useState(initial?.delivery_days || 3);
  const [revisions, setRevisions] = useState(initial?.revisions || 1);
  const [tagsInput, setTagsInput] = useState((initial?.tags || []).join(", "));
  const [status, setStatus] = useState(initial?.status || "active");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);

    const tags = tagsInput
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 8);

    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setError("Not signed in");
      setBusy(false);
      return;
    }

    const payload = {
      title: title.trim(),
      description: description.trim(),
      price,
      currency,
      delivery_days: deliveryDays,
      revisions,
      tags,
      status,
      updated_at: new Date().toISOString(),
    };

    if (mode === "create") {
      const { data, error: err } = await supabase
        .from("gigs")
        .insert({
          ...payload,
          freelancer_id: user.id,
        })
        .select("id")
        .single();
      setBusy(false);
      if (err) {
        setError(err.message);
        return;
      }
      router.push(`/gigs/${data.id}`);
      router.refresh();
      return;
    }

    const { error: err } = await supabase
      .from("gigs")
      .update(payload)
      .eq("id", gigId!)
      .eq("freelancer_id", user.id);
    setBusy(false);
    if (err) {
      setError(err.message);
      return;
    }
    router.push(`/gigs/${gigId}`);
    router.refresh();
  }

  return (
    <form
      onSubmit={submit}
      className="space-y-4 rounded-xl border border-gray-100 bg-white p-6 shadow-sm"
    >
      {error && (
        <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">
          {error}
        </div>
      )}

      <div>
        <label className="text-sm font-medium text-gray-700">Title</label>
        <input
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="mt-1.5 w-full rounded-lg border border-gray-200 px-3.5 py-2.5 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
          placeholder="I will design a modern landing page"
        />
      </div>

      <div>
        <label className="text-sm font-medium text-gray-700">Description</label>
        <textarea
          required
          rows={5}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="mt-1.5 w-full rounded-lg border border-gray-200 px-3.5 py-2.5 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
          placeholder="What is included, what you need from the client…"
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="text-sm font-medium text-gray-700">Price</label>
          <input
            type="number"
            min={1}
            required
            value={price}
            onChange={(e) => setPrice(Number(e.target.value))}
            className="mt-1.5 w-full rounded-lg border border-gray-200 px-3.5 py-2.5 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
          />
        </div>
        <div>
          <label className="text-sm font-medium text-gray-700">Currency</label>
          <select
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-gray-200 px-3.5 py-2.5 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
          >
            <option value="NGN">NGN (₦)</option>
            <option value="USD">USD ($)</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="text-sm font-medium text-gray-700">Delivery days</label>
          <input
            type="number"
            min={1}
            max={90}
            value={deliveryDays}
            onChange={(e) => setDeliveryDays(Number(e.target.value))}
            className="mt-1.5 w-full rounded-lg border border-gray-200 px-3.5 py-2.5 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
          />
        </div>
        <div>
          <label className="text-sm font-medium text-gray-700">Revisions</label>
          <input
            type="number"
            min={0}
            max={20}
            value={revisions}
            onChange={(e) => setRevisions(Number(e.target.value))}
            className="mt-1.5 w-full rounded-lg border border-gray-200 px-3.5 py-2.5 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
          />
        </div>
      </div>

      <div>
        <label className="text-sm font-medium text-gray-700">
          Tags (comma separated)
        </label>
        <input
          value={tagsInput}
          onChange={(e) => setTagsInput(e.target.value)}
          className="mt-1.5 w-full rounded-lg border border-gray-200 px-3.5 py-2.5 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
          placeholder="Logo, Branding, Figma"
        />
      </div>

      <div>
        <label className="text-sm font-medium text-gray-700">Status</label>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="mt-1.5 w-full rounded-lg border border-gray-200 px-3.5 py-2.5 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
        >
          <option value="active">Active (public)</option>
          <option value="paused">Paused</option>
          <option value="draft">Draft</option>
        </select>
      </div>

      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="outline" onClick={() => router.back()}>
          Cancel
        </Button>
        <Button type="submit" disabled={busy}>
          {busy && <Loader2 className="h-4 w-4 animate-spin" />}
          {mode === "create" ? "Create gig" : "Save changes"}
        </Button>
      </div>
    </form>
  );
}
