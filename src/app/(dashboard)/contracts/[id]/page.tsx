import { createClient } from "@/lib/supabase/server";
import { redirect, notFound } from "next/navigation";
import { ContractDetailClient } from "./contract-detail-client";

export default async function ContractDetailPage({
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

  const { data: contract } = await supabase
    .from("contracts")
    .select("*")
    .eq("id", id)
    .single();

  if (!contract) notFound();

  if (contract.client_id !== user.id && contract.freelancer_id !== user.id) {
    redirect("/contracts");
  }

  const { data: criteria } = await supabase
    .from("contract_criteria")
    .select("*")
    .eq("contract_id", id)
    .order("sort_order", { ascending: true });

  const otherId =
    contract.client_id === user.id ? contract.freelancer_id : contract.client_id;

  const { data: otherProfile } = await supabase
    .from("profiles")
    .select("id, full_name, headline, avatar_url, paystack_recipient_code, account_number")
    .eq("id", otherId)
    .single();

  return (
    <ContractDetailClient
      contract={contract}
      criteria={criteria || []}
      userId={user.id}
      otherProfile={otherProfile}
    />
  );
}
