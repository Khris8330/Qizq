import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { GigForm } from "../gig-form";

export default async function NewGigPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (profile?.role === "client") {
    redirect("/gigs");
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Create a gig</h1>
        <p className="mt-1 text-gray-500">
          Offer a fixed-price service clients can order quickly.
        </p>
      </div>
      <GigForm mode="create" />
    </div>
  );
}
