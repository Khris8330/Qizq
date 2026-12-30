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

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function getProfile(row: any) {
  const p = row?.profiles;
  if (!p) return null;
  return Array.isArray(p) ? p[0] : p;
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

  // Count jobs this client has actually posted (not jobs_completed on profile)
  const { count: jobsPostedCount } = await supabase
    .from("jobs")
    .select("id", { count: "exact", head: true })
    .eq("client_id", j.client_id);

  const { data: profile } = user
    ? await supabase.from("profiles").select("skills").eq("id", user.id).single()
    : { data: null };

  const userSkills: string[] = (profile?.skills as string[] | null) || [];
  const skills: string[] = (j.skills_required as string[] | null) || [];
  let match = 50;
  if (userSkills.length && skills.length) {
    const overlap = skills.filter((s) =>
      userSkills.some((us) => us.toLowerCase() === s.toLowerCase())
    ).length;
    match = Math.min(99, Math.round(40 + (overlap / skills.length) * 60));
  }

  const isOwner = user?.id === j.client_id;
  const client = getProfile(j);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let proposals: any[] = [];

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

    proposals = (props || []).map((p) => {
      const fp = getProfile(p);
      return {
        ...p,
        profiles: fp,
      };
    });
  }

  const job = {
    id: j.id as string,
    title: j.title as string,
    client_name: (client?.full_name as string) || "Client",
    client_rating: Number(client?.average_rating) || 0,
    client_jobs: jobsPostedCount ?? 0,
    is_verified: Boolean(client?.is_verified),
    budget_min: Number(j.budget_min) || 0,
    budget_max: Number(j.budget_max) || 0,
    budget_type: (j.budget_type === "hourly" ? "hourly" : "fixed") as
      | "fixed"
      | "hourly",
    currency: (j.currency as string) || "NGN",
    description: j.description as string,
    skills,
    posted_at: timeAgo(
      (j.published_at as string | null) || (j.created_at as string | null)
    ),
    avg_bid: 0,
    match_score: match,
    experience_level: (j.experience_level as string) || "—",
    proposals_count: Number(j.proposals_count) || proposals.length,
    duration: (j.duration as string) || "—",
    client_id: j.client_id as string,
    status: (j.status as string) || "open",
  };

  return (
    <JobDetailClient
      job={job}
      isOwner={!!isOwner}
      proposals={proposals}
      currentUserId={user?.id || null}
    />
  );
}
