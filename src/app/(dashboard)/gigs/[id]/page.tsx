import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { Clock, Star } from "lucide-react";

export default async function GigDetailPage({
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

  const { data: gig } = await supabase
    .from("gigs")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (!gig) notFound();

  const isOwner = gig.freelancer_id === user.id;
  if (gig.status !== "active" && !isOwner) notFound();

  const { data: freelancer } = await supabase
    .from("profiles")
    .select("id, full_name, headline, average_rating, avatar_url")
    .eq("id", gig.freelancer_id)
    .maybeSingle();

  const symbol = gig.currency === "NGN" || !gig.currency ? "₦" : "$";
  const tags = (gig.tags as string[]) || [];

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link
        href="/gigs"
        className="text-sm font-medium text-gray-500 hover:text-brand"
      >
        ← Back to gigs
      </Link>

      <div className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{gig.title}</h1>
            <p className="mt-1 text-sm text-gray-500">
              by{" "}
              <Link
                href={`/profile/${gig.freelancer_id}`}
                className="font-medium text-brand hover:underline"
              >
                {freelancer?.full_name || "Freelancer"}
              </Link>
              {freelancer?.headline ? ` · ${freelancer.headline}` : ""}
            </p>
          </div>
          <p className="text-2xl font-bold text-gray-900">
            {symbol}
            {Number(gig.price).toLocaleString()}
          </p>
        </div>

        <div className="mt-4 flex flex-wrap gap-3 text-sm text-gray-600">
          <span className="inline-flex items-center gap-1">
            <Clock className="h-4 w-4" />
            {gig.delivery_days} day delivery
          </span>
          <span>{gig.revisions ?? 0} revision(s)</span>
          {Number(gig.average_rating) > 0 && (
            <span className="inline-flex items-center gap-1 text-amber-600">
              <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
              {Number(gig.average_rating).toFixed(1)}
            </span>
          )}
          <span className="capitalize">{gig.status}</span>
        </div>

        <p className="mt-6 whitespace-pre-line text-sm leading-relaxed text-gray-700">
          {gig.description}
        </p>

        {tags.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-1.5">
            {tags.map((t) => (
              <span
                key={t}
                className="rounded-full bg-brand/5 px-2.5 py-0.5 text-xs font-medium text-brand"
              >
                {t}
              </span>
            ))}
          </div>
        )}

        <div className="mt-6 flex flex-wrap gap-2">
          {isOwner ? (
            <>
              <Button asChild>
                <Link href={`/gigs/${gig.id}/edit`}>Edit gig</Link>
              </Button>
              <Button variant="outline" asChild>
                <Link href="/gigs">My gigs</Link>
              </Button>
            </>
          ) : (
            <>
              <Button asChild>
                <Link href={`/messages?with=${gig.freelancer_id}`}>
                  Message seller
                </Link>
              </Button>
              <Button variant="outline" asChild>
                <Link href={`/profile/${gig.freelancer_id}`}>View profile</Link>
              </Button>
            </>
          )}
        </div>
        {!isOwner && (
          <p className="mt-3 text-xs text-gray-400">
            Order checkout for gigs will connect to escrow in a later step. For
            now, message the freelancer to start.
          </p>
        )}
      </div>
    </div>
  );
}
