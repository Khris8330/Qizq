"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Clock, Star } from "lucide-react";

type GigRow = {
  id: string;
  title: string;
  description: string;
  price: number;
  currency: string;
  delivery_days: number;
  tags: string[];
  status: string;
  average_rating: number;
  orders_count: number;
  freelancer_name: string;
  freelancer_id: string;
  owner: boolean;
};

export function GigsListClient({
  gigs,
  mode,
}: {
  gigs: GigRow[];
  mode: "manage" | "browse";
}) {
  const router = useRouter();

  async function setStatus(id: string, status: string) {
    const supabase = createClient();
    await supabase.from("gigs").update({ status, updated_at: new Date().toISOString() }).eq("id", id);
    router.refresh();
  }

  if (gigs.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-gray-200 bg-white p-12 text-center">
        <p className="text-sm text-gray-500">
          {mode === "manage"
            ? "You have not created any gigs yet."
            : "No active gigs right now."}
        </p>
        {mode === "manage" && (
          <Link
            href="/gigs/new"
            className="mt-3 inline-block text-sm font-medium text-brand hover:underline"
          >
            Create your first gig →
          </Link>
        )}
      </div>
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {gigs.map((g) => {
        const symbol = g.currency === "NGN" || !g.currency ? "₦" : "$";
        return (
          <div
            key={g.id}
            className="flex flex-col rounded-xl border border-gray-100 bg-white p-5 shadow-sm"
          >
            <div className="flex items-start justify-between gap-2">
              <Link
                href={`/gigs/${g.id}`}
                className="font-semibold text-gray-900 hover:text-brand"
              >
                {g.title}
              </Link>
              {mode === "manage" && (
                <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium capitalize text-gray-600">
                  {g.status}
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-gray-500">{g.freelancer_name}</p>
            <p className="mt-2 line-clamp-2 flex-1 text-sm text-gray-600">
              {g.description}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
              <span className="font-bold text-gray-900">
                {symbol}
                {g.price.toLocaleString()}
              </span>
              <span className="inline-flex items-center gap-1 text-gray-500">
                <Clock className="h-3.5 w-3.5" />
                {g.delivery_days} day{g.delivery_days === 1 ? "" : "s"}
              </span>
              {g.average_rating > 0 && (
                <span className="inline-flex items-center gap-0.5 text-amber-600">
                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                  {g.average_rating.toFixed(1)}
                </span>
              )}
            </div>
            {g.tags?.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1">
                {g.tags.slice(0, 4).map((t) => (
                  <span
                    key={t}
                    className="rounded-full bg-brand/5 px-2 py-0.5 text-[10px] font-medium text-brand"
                  >
                    {t}
                  </span>
                ))}
              </div>
            )}
            {mode === "manage" && (
              <div className="mt-4 flex flex-wrap gap-2">
                {g.status !== "active" && (
                  <Button size="sm" onClick={() => setStatus(g.id, "active")}>
                    Publish
                  </Button>
                )}
                {g.status === "active" && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setStatus(g.id, "paused")}
                  >
                    Pause
                  </Button>
                )}
                <Button size="sm" variant="ghost" asChild>
                  <Link href={`/gigs/${g.id}/edit`}>Edit</Link>
                </Button>
              </div>
            )}
            {mode === "browse" && (
              <div className="mt-4">
                <Button size="sm" asChild>
                  <Link href={`/gigs/${g.id}`}>View gig</Link>
                </Button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
