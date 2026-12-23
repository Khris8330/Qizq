import { createClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import { JobDetailClient } from "./job-detail-client";

function timeAgo(iso: string | null) {
  if (!iso) return "Recently";
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins || 1} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

export default async function JobDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: j } = await supabase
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
    .eq("id", id)
    .single();

  if (!j) {
    notFound();
  }

  const { data: profile } = user
    ? await supabase.from("profiles").select("skills").eq("id", user.id).single()
    : { data: null };

  const userSkills: string[] = profile?.skills || [];
  const skills = j.skills_required || [];
  let match = 50;
  if (userSkills.length && skills.length) {
    const overlap = skills.filter((s: string) =>
      userSkills.some((us) => us.toLowerCase() === s.toLowerCase())
    ).length;
    match = Math.min(99, Math.round(40 + (overlap / skills.length) * 60));
  }

  // Check if current user is the client (to show proposals management)
  const isOwner = user?.id === j.client_id;

  let proposals: {
    id: string;
    bid_amount: number;
    currency: string;
    delivery_days: number | null;
    cover_letter: string | null;
    status: string;
    created_at: string;
    freelancer_id: string;
    profiles: { full_name: string | null; headline: string | null; average_rating: number | null } | null;
  }[] = [];

  if (isOwner) {
    const { data: props } = await supabase
      .from("proposals")
      .select(
        `
        id,
        bid_amount,
        currency,
        delivery_days,
        cover_letter,
        status,
        created_at,
        freelancer_id,
        profiles:freelancer_id (
          full_name,
          headline,
          average_rating
        )
      `
      )
      .eq("job_id", id)
      .order("created_at", { ascending: false });
    proposals = props || [];
  }

  const job = {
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
    experience_level: j.experience_level || "—",
    proposals_count: j.proposals_count || proposals.length,
    duration: j.duration || "—",
    client_id: j.client_id,
    status: j.status,
  };

  return (
    <JobDetailClient
      job={job}
      isOwner={isOwner}
      proposals={proposals}
      currentUserId={user?.id || null}
    />
  );
}