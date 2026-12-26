import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PlusCircle } from "lucide-react";
import { GigsListClient } from "./gigs-list-client";

export default async function GigsPage() {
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

  const isClient = profile?.role === "client";

  if (isClient) {
    // Clients browse active gigs
    const { data: gigs } = await supabase
      .from("gigs")
      .select(
        `
        id, title, description, price, currency, delivery_days, tags, status, average_rating, orders_count,
        profiles:freelancer_id ( id, full_name, average_rating )
      `
      )
      .eq("status", "active")
      .order("created_at", { ascending: false })
      .limit(50);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rows = ((gigs || []) as any[]).map((g) => {
      const p = Array.isArray(g.profiles) ? g.profiles[0] : g.profiles;
      return {
        id: g.id as string,
        title: g.title as string,
        description: g.description as string,
        price: Number(g.price),
        currency: (g.currency as string) || "NGN",
        delivery_days: Number(g.delivery_days) || 3,
        tags: (g.tags as string[]) || [],
        status: g.status as string,
        average_rating: Number(g.average_rating) || 0,
        orders_count: Number(g.orders_count) || 0,
        freelancer_name: (p?.full_name as string) || "Freelancer",
        freelancer_id: (p?.id as string) || "",
        owner: false,
      };
    });

    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Browse gigs</h1>
          <p className="mt-1 text-gray-500">
            Fixed-price services from freelancers on Qizq.
          </p>
        </div>
        <GigsListClient gigs={rows} mode="browse" />
      </div>
    );
  }

  const { data: myGigs } = await supabase
    .from("gigs")
    .select(
      "id, title, description, price, currency, delivery_days, tags, status, average_rating, orders_count, impressions, clicks"
    )
    .eq("freelancer_id", user.id)
    .order("created_at", { ascending: false });

  const rows = (myGigs || []).map((g) => ({
    id: g.id as string,
    title: g.title as string,
    description: g.description as string,
    price: Number(g.price),
    currency: (g.currency as string) || "NGN",
    delivery_days: Number(g.delivery_days) || 3,
    tags: (g.tags as string[]) || [],
    status: g.status as string,
    average_rating: Number(g.average_rating) || 0,
    orders_count: Number(g.orders_count) || 0,
    freelancer_name: "You",
    freelancer_id: user.id,
    owner: true,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">My gigs</h1>
          <p className="mt-1 text-gray-500">
            Package your services so clients can order without a long job post.
          </p>
        </div>
        <Link
          href="/gigs/new"
          className="inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-brand/90"
        >
          <PlusCircle className="h-4 w-4" />
          Create a gig
        </Link>
      </div>
      <GigsListClient gigs={rows} mode="manage" />
    </div>
  );
}
