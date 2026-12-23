import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { ProfileClient } from "./profile-client";

export default async function ProfilePage() {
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

  // Fallback mock data while profile is incomplete
  const displayProfile = {
    full_name: profile?.full_name || "Sara Aziz",
    headline: profile?.headline || "UI/UX Designer & Webflow Developer",
    location: profile?.location || "Lagos, Nigeria",
    hourly_rate: profile?.hourly_rate || 65,
    currency: profile?.currency || "USD",
    bio:
      profile?.bio ||
      "Passionate UI/UX designer with 6+ years of experience creating clean, user-centered digital products. I specialize in SaaS dashboards, landing pages, and design systems. I work closely with clients to turn complex requirements into simple, beautiful interfaces.",
    skills: profile?.skills || [
      "UI/UX Design",
      "Figma",
      "Webflow",
      "Prototyping",
      "Design Systems",
      "User Research",
      "Responsive Design",
      "Framer",
    ],
    is_top_rated: profile?.is_top_rated ?? true,
    is_available: profile?.is_available ?? true,
    response_time: profile?.response_time || "1 hour",
    response_rate: profile?.response_rate || 98,
    rating: profile?.rating || 5.0,
    reviews_count: profile?.reviews_count || 47,
    jobs_completed: profile?.jobs_completed || 128,
    avatar_url: profile?.avatar_url || null,
  };

  return <ProfileClient profile={displayProfile} />;
}