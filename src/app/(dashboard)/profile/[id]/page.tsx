import { createClient } from "@/lib/supabase/server";
import { notFound, redirect } from "next/navigation";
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

  if (!user) {
    redirect(`/login?redirect=/profile/${id}`);
  }

  if (user.id === id) {
    redirect("/profile");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", id)
    .single();

  if (!profile) {
    notFound();
  }

  const { data: portfolio } = await supabase
    .from("portfolio_items")
    .select("id, title, description, image_url, project_url")
    .eq("profile_id", id)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: false });

  const display = {
    id: profile.id,
    full_name: profile.full_name || "User",
    headline: profile.headline || "Freelancer",
    location: profile.location || "",
    hourly_rate: Number(profile.hourly_rate) || 0,
    currency: profile.currency || "USD",
    bio: profile.bio || "This freelancer hasn’t added a bio yet.",
    skills: profile.skills || [],
    is_top_rated: profile.is_top_rated ?? false,
    is_available: profile.availability === "available",
    response_time: profile.response_time_hours
      ? `${profile.response_time_hours} hour${profile.response_time_hours === 1 ? "" : "s"}`
      : "—",
    response_rate: 98,
    rating: Number(profile.average_rating) || 0,
    reviews_count: 0,
    jobs_completed: profile.jobs_completed || 0,
    avatar_url: profile.avatar_url || null,
  };

  return (
    <PublicProfileClient
      profile={display}
      currentUserId={user.id}
      portfolio={portfolio || []}
    />
  );
}