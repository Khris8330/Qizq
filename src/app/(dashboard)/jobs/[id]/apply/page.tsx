import { createClient } from "@/lib/supabase/server";
import { notFound, redirect } from "next/navigation";
import { ApplyClient } from "./apply-client";

export default async function ApplyPage({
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
    redirect(`/login?redirect=/jobs/${id}/apply`);
  }

  const { data: job } = await supabase
    .from("jobs")
    .select("id, title, budget_min, budget_max, currency, budget_type, status, client_id")
    .eq("id", id)
    .single();

  if (!job || job.status !== "open") {
    notFound();
  }

  if (job.client_id === user.id) {
    redirect(`/jobs/${id}`);
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, hourly_rate, currency")
    .eq("id", user.id)
    .single();

  return (
    <ApplyClient
      job={{
        id: job.id,
        title: job.title,
        budget_min: Number(job.budget_min) || 0,
        budget_max: Number(job.budget_max) || 0,
        currency: job.currency || "USD",
        budget_type: job.budget_type || "fixed",
      }}
      userId={user.id}
      defaultRate={Number(profile?.hourly_rate) || 40}
      defaultCurrency={profile?.currency || job.currency || "USD"}
    />
  );
}