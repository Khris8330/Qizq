import { createClient } from "@/lib/supabase/server";
import { redirect, notFound } from "next/navigation";
import { PublicProfileClient } from "./public-profile-client";

export default async function PublicProfilePage({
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

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (!profile) notFound();

  const { data: portfolio } = await supabase
    .from("portfolio_items")
    .select("id, title, description, image_url, project_url")
    .eq("profile_id", id)
    .order("sort_order", { ascending: true });

  const { data: reviews } = await supabase
    .from("reviews")
    .select(
      "id, rating, comment, created_at, reviewer_id, profiles:reviewer_id (full_name)"
    )
    .eq("reviewee_id", id)
    .eq("is_public", true)
    .order("created_at", { ascending: false })
    .limit(20);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const reviewRows = ((reviews || []) as any[]).map((r) => {
    const p = r.profiles;
    const reviewer = Array.isArray(p) ? p[0] : p;
    return {
      id: r.id as string,
      rating: Number(r.rating),
      comment: (r.comment as string) || null,
      created_at: r.created_at as string,
      reviewer_name: (reviewer?.full_name as string) || "User",
    };
  });

  return (
    <PublicProfileClient
      currentUserId={user.id}
      profile={{
        id: profile.id,
        full_name: profile.full_name || "User",
        headline: profile.headline || "",
        location: profile.location || "",
        hourly_rate: Number(profile.hourly_rate) || 0,
        currency: profile.currency || "NGN",
        bio: profile.bio || "No bio yet.",
        skills: profile.skills || [],
        is_top_rated: Boolean(profile.is_top_rated),
        is_available: profile.availability === "available",
        response_time: "Usually within a day",
        response_rate: 100,
        rating: Number(profile.average_rating) || 0,
        reviews_count: Number(profile.reviews_count) || reviewRows.length,
        jobs_completed: Number(profile.jobs_completed) || 0,
        avatar_url: profile.avatar_url,
      }}
      portfolio={portfolio || []}
      reviews={reviewRows}
    />
  );
}
