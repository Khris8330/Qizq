import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { ProfileClient } from "./profile-client";

export default async function OwnProfilePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  const { data: portfolio } = await supabase
    .from("portfolio_items")
    .select("id, title, description, image_url, project_url")
    .eq("profile_id", user.id)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: false });

  const displayProfile = {
    full_name: profile?.full_name || "User",
    headline: profile?.headline || "Freelancer",
    location: profile?.location || "",
    hourly_rate: Number(profile?.hourly_rate) || 0,
    currency: profile?.currency || "USD",
    bio:
      profile?.bio ||
      "Complete your profile in Settings so clients can learn more about you.",
    skills: profile?.skills || [],
    is_top_rated: profile?.is_top_rated ?? false,
    is_available: profile?.availability === "available",
    response_time: profile?.response_time_hours
      ? `${profile.response_time_hours} hours`
      : "—",
    response_rate: 98,
    rating: Number(profile?.average_rating) || 0,
    reviews_count: 0,
    jobs_completed: profile?.jobs_completed || 0,
    avatar_url: profile?.avatar_url || null,
  };

  return (
    <ProfileClient
      profile={displayProfile}
      portfolio={portfolio || []}
      isOwn
    />
  );
}