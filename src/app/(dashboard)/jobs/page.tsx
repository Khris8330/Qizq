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

export default async function JobsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: profile } = user
    ? await supabase.from("profiles").select("skills").eq("id", user.id).single()
    : { data: null };

  const userSkills: string[] = profile?.skills || [];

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

  const mapped = (jobs || []).map((j: {
    id: string;
    title: string;
    description: string;
    budget_min: number | null;
    budget_max: number | null;
    budget_type: string | null;
    currency: string | null;
    skills_required: string[] | null;
    experience_level: string | null;
    duration: string | null;
    proposals_count: number | null;
    published_at: string | null;
    created_at: string | null;
    client_id: string;
    profiles: {
      full_name: string | null;
      average_rating: number | null;
      jobs_completed: number | null;
      is_verified: boolean | null;
    } | null;
  }) => {
    const skills = j.skills_required || [];
    // Simple skill-overlap match score (placeholder until ML engine)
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
      id: j.id,
      title: j.title,
      client_name: j.profiles?.full_name || "Client",
      client_rating: Number(j.profiles?.average_rating) || 0,
      client_jobs: j.profiles?.jobs_completed || 0,
      is_verified: j.profiles?.is_verified || false,
      budget_min: Number(j.budget_min) || 0,
      budget_max: Number(j.budget_max) || 0,
      budget_type: (j.budget_type === "hourly" ? "hourly" : "fixed") as "fixed" | "hourly",
      currency: j.currency || "USD",
      description: j.description,
      skills,
      posted_at: timeAgo(j.published_at || j.created_at),
      avg_bid: 0,
      match_score: match,
      experience_level: j.experience_level || "",
      proposals_count: j.proposals_count || 0,
      duration: j.duration || "",
    };
  });

  return <JobSearchClient jobs={mapped} />;
}