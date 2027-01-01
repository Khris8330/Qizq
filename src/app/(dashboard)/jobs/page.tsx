import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { JobSearchClient } from "./job-search-client";

function timeAgo(iso: string | null) {
  if (!iso) return "Recently";
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins || 1} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} day${days === 1 ? "" : "s"} ago`;
  return new Date(iso).toLocaleDateString();
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function getProfile(row: any) {
  const p = row?.profiles;
  if (!p) return null;
  return Array.isArray(p) ? p[0] : p;
}

export default async function JobsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: profile } = user
    ? await supabase.from("profiles").select("skills").eq("id", user.id).single()
    : { data: null };

  const userSkills: string[] = (profile?.skills as string[] | null) || [];

  const { data: jobs } = await supabase
    .from("jobs")
    .select(
      `
      id,
      title,
      description,
      budget_min,
      budget_max,
      budget_type,
      currency,
      skills_required,
      experience_level,
      duration,
      proposals_count,
      published_at,
      created_at,
      status,
      client_id,
      profiles:client_id (
        full_name,
        average_rating,
        jobs_completed,
        is_verified
      )
    `
    )
    .eq("status", "open")
    .order("published_at", { ascending: false });

  let savedIds: string[] = [];
  if (user) {
    const { data: saved } = await supabase
      .from("saved_items")
      .select("entity_id")
      .eq("profile_id", user.id)
      .eq("entity_type", "job");
    savedIds = (saved || []).map((s) => s.entity_id as string);
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const mapped = ((jobs || []) as any[]).map((j) => {
    const skills: string[] = j.skills_required || [];
    const client = getProfile(j);
    let match = 50;
    if (userSkills.length && skills.length) {
      const overlap = skills.filter((s) =>
        userSkills.some((us) => us.toLowerCase() === s.toLowerCase())
      ).length;
      match = Math.min(99, Math.round(40 + (overlap / skills.length) * 60));
    } else if (skills.length) {
      match = 55;
    }

    return {
      id: j.id as string,
      title: j.title as string,
      client_name: (client?.full_name as string) || "Client",
      client_rating: Number(client?.average_rating) || 0,
      client_jobs: Number(client?.jobs_completed) || 0,
      is_verified: Boolean(client?.is_verified),
      budget_min: Number(j.budget_min) || 0,
      budget_max: Number(j.budget_max) || 0,
      budget_type: (j.budget_type === "hourly" ? "hourly" : "fixed") as
        | "fixed"
        | "hourly",
      currency: (j.currency as string) || "NGN",
      description: j.description as string,
      skills,
      experience_level: (j.experience_level as string) || "",
      duration: (j.duration as string) || "",
      proposals_count: Number(j.proposals_count) || 0,
      posted_at: timeAgo(j.published_at || j.created_at),
      posted_ts: new Date(j.published_at || j.created_at || 0).getTime(),
      avg_bid: 0,
      match_score: match,
      saved: savedIds.includes(j.id),
    };
  });

  return (
    <Suspense
      fallback={
        <div className="rounded-xl border border-gray-100 bg-white p-8 text-sm text-gray-500">
          Loading jobs…
        </div>
      }
    >
      <JobSearchClient jobs={mapped} userId={user?.id || null} />
    </Suspense>
  );
}
