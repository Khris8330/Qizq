import { createClient } from "@/lib/supabase/server";
import { notFound, redirect } from "next/navigation";
import { EditJobClient } from "./edit-job-client";

export default async function EditJobPage({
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
    redirect(`/login?redirect=/jobs/${id}/edit`);
  }

  const { data: job } = await supabase
    .from("jobs")
    .select("*")
    .eq("id", id)
    .single();

  if (!job) notFound();
  if (job.client_id !== user.id) redirect(`/jobs/${id}`);

  return (
    <EditJobClient
      job={{
        id: job.id,
        title: job.title,
        description: job.description,
        budget_min: Number(job.budget_min) || 0,
        budget_max: Number(job.budget_max) || 0,
        currency: job.currency || "USD",
        budget_type: (job.budget_type === "hourly" ? "hourly" : "fixed") as "fixed" | "hourly",
        experience_level: job.experience_level || "Intermediate",
        duration: job.duration || "",
        skills_required: job.skills_required || [],
        status: job.status || "open",
      }}
    />
  );
}