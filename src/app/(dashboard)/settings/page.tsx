import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { SettingsClient } from "./settings-client";
import { PortfolioSection } from "./portfolio-section";
import { PayoutSection } from "@/components/settings/payout-section";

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

  const role = profile?.role || "freelancer";
  const isFreelancer = role === "freelancer";

  const { data: portfolio } = isFreelancer
    ? await supabase
        .from("portfolio_items")
        .select(
          "id, title, description, image_url, project_url, skills_used, is_featured"
        )
        .eq("profile_id", user.id)
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: false })
    : { data: [] };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <SettingsClient
        userId={user.id}
        email={user.email || ""}
        initialCompletion={profile?.profile_completion || 0}
        initialProfile={{
          full_name: profile?.full_name || "",
          headline: profile?.headline || "",
          location: profile?.location || "",
          hourly_rate: Number(profile?.hourly_rate) || 25,
          currency: profile?.currency || "NGN",
          bio: profile?.bio || "",
          skills: profile?.skills || [],
          availability: profile?.availability || "available",
          role: role,
        }}
      />
      {isFreelancer && (
        <>
          <PayoutSection
            initial={{
              bank_code: profile?.bank_code || null,
              bank_name: profile?.bank_name || null,
              account_number: profile?.account_number || null,
              account_name: profile?.account_name || null,
            }}
          />
          <PortfolioSection userId={user.id} initialItems={portfolio || []} />
        </>
      )}
    </div>
  );
}
