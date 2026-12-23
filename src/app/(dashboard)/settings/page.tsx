import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { SettingsClient } from "./settings-client";

export default async function SettingsPage() {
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

  return (
    <SettingsClient
      userId={user.id}
      email={user.email || ""}
      initialCompletion={profile?.profile_completion || 0}
      initialProfile={{
        full_name: profile?.full_name || "",
        headline: profile?.headline || "",
        location: profile?.location || "",
        hourly_rate: Number(profile?.hourly_rate) || 25,
        currency: profile?.currency || "USD",
        bio: profile?.bio || "",
        skills: profile?.skills || [],
        availability: profile?.availability || "available",
        role: profile?.role || "freelancer",
      }}
    />
  );
}