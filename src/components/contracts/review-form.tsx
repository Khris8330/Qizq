"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Loader2, Star } from "lucide-react";

export function ReviewForm({
  contractId,
  revieweeId,
  revieweeName,
  existing,
}: {
  contractId: string;
  revieweeId: string;
  revieweeName: string;
  existing?: { rating: number; comment: string | null } | null;
}) {
  const router = useRouter();
  const [rating, setRating] = useState(existing?.rating || 0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState(existing?.comment || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(!!existing);

  async function submit() {
    if (rating < 1 || rating > 5) {
      setError("Pick a rating from 1 to 5");
      return;
    }
    setBusy(true);
    setError(null);
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setError("Not signed in");
      setBusy(false);
      return;
    }

    const { error: err } = await supabase.from("reviews").upsert(
      {
        contract_id: contractId,
        reviewer_id: user.id,
        reviewee_id: revieweeId,
        rating,
        comment: comment.trim() || null,
        is_public: true,
      },
      { onConflict: "contract_id,reviewer_id" }
    );

    if (err) {
      setError(err.message);
      setBusy(false);
      return;
    }

    await supabase.rpc("refresh_profile_rating", { p_user_id: revieweeId });

    await supabase.rpc("create_notification", {
      p_user_id: revieweeId,
      p_type: "general",
      p_title: "New review",
      p_body: `You received a ${rating}-star review.`,
      p_data: { contract_id: contractId },
      p_link: `/profile/${revieweeId}`,
    });

    setDone(true);
    setBusy(false);
    router.refresh();
  }

  if (done && existing) {
    return (
      <section className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-gray-900">Your review</h2>
        <div className="mt-2 flex items-center gap-1 text-amber-500">
          {Array.from({ length: 5 }).map((_, i) => (
            <Star
              key={i}
              className={`h-5 w-5 ${
                i < (existing?.rating || rating)
                  ? "fill-amber-400 text-amber-400"
                  : "text-gray-200"
              }`}
            />
          ))}
        </div>
        {existing?.comment && (
          <p className="mt-2 text-sm text-gray-600">{existing.comment}</p>
        )}
      </section>
    );
  }

  return (
    <section className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
      <h2 className="text-lg font-semibold text-gray-900">
        Rate {revieweeName}
      </h2>
      <p className="mt-1 text-sm text-gray-500">
        Leave a public review after this completed contract.
      </p>

      <div className="mt-4 flex gap-1">
        {Array.from({ length: 5 }).map((_, i) => {
          const value = i + 1;
          const active = value <= (hover || rating);
          return (
            <button
              key={value}
              type="button"
              onMouseEnter={() => setHover(value)}
              onMouseLeave={() => setHover(0)}
              onClick={() => setRating(value)}
              className="p-0.5"
              aria-label={`${value} stars`}
            >
              <Star
                className={`h-8 w-8 transition ${
                  active
                    ? "fill-amber-400 text-amber-400"
                    : "text-gray-200 hover:text-amber-200"
                }`}
              />
            </button>
          );
        })}
      </div>

      <textarea
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        rows={3}
        placeholder="What went well? Optional but helpful."
        className="mt-4 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
      />

      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
      {done && !existing && (
        <p className="mt-2 text-sm text-emerald-700">Review submitted. Thank you.</p>
      )}

      {!done && (
        <Button className="mt-3" onClick={submit} disabled={busy}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          Submit review
        </Button>
      )}
    </section>
  );
}
