import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { PostJobClient } from "./post-job-client";

export default async function PostJobPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?redirect=/jobs/new");
  }

  return <PostJobClient userId={user.id} />;
}