import { createClient } from "@/lib/supabase/server";
import { notFound, redirect } from "next/navigation";
import { ApplyClient } from "./apply-client";

const mockJobs: Record<string, { id: string; title: string; budget_min: number; budget_max: number; currency: string; budget_type: string }> = {
  "1": {
    id: "1",
    title: "UI/UX Design for SaaS Dashboard",
    budget_min: 800,
    budget_max: 1500,
    currency: "USD",
    budget_type: "fixed",
  },
  "2": {
    id: "2",
    title: "Frontend Development with React",
    budget_min: 600,
    budget_max: 1200,
    currency: "USD",
    budget_type: "fixed",
  },
  "3": {
    id: "3",
    title: "Data Visualization Dashboard Expert",
    budget_min: 500,
    budget_max: 1000,
    currency: "USD",
    budget_type: "fixed",
  },
};

export default async function ApplyPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const job = mockJobs[id];

  if (!job) {
    notFound();
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/login?redirect=/jobs/${id}/apply`);
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, hourly_rate, currency")
    .eq("id", user.id)
    .single();

  return (
    <ApplyClient
      job={job}
      userId={user.id}
      defaultRate={profile?.hourly_rate || 40}
      defaultCurrency={profile?.currency || job.currency}
    />
  );
}