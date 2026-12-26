import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { GigForm } from "../../gig-form";

export default async function EditGigPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: gig } = await supabase
    .from("gigs")
    .select("*")
    .eq("id", id)
    .eq("freelancer_id", user.id)
    .maybeSingle();

  if (!gig) notFound();

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Edit gig</h1>
        <p className="mt-1 text-gray-500">{gig.title}</p>
      </div>
      <GigForm
        mode="edit"
        gigId={gig.id}
        initial={{
          title: gig.title,
          description: gig.description,
          price: Number(gig.price),
          currency: gig.currency || "NGN",
          delivery_days: Number(gig.delivery_days) || 3,
          revisions: Number(gig.revisions) || 0,
          tags: (gig.tags as string[]) || [],
          status: gig.status || "active",
        }}
      />
    </div>
  );
}
