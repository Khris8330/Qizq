import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { ContractsClient } from "./contracts-client";

export default async function ContractsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: contracts } = await supabase
    .from("contracts")
    .select(
      "id, title, amount, currency, status, payment_status, start_date, due_date, created_at, client_id, freelancer_id, job_id"
    )
    .or(`client_id.eq.${user.id},freelancer_id.eq.${user.id}`)
    .order("created_at", { ascending: false });

  const list = (contracts || []).map((c) => ({
    ...c,
    amount: Number(c.amount),
  }));

  return (
    <Suspense fallback={<div className="p-6 text-sm text-gray-500">Loading contracts…</div>}>
      <ContractsClient contracts={list} userId={user.id} />
    </Suspense>
  );
}
