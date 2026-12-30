import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { redirect, notFound } from "next/navigation";
import { ContractDetailClient } from "./contract-detail-client";
import { ReviewForm } from "@/components/contracts/review-form";
import { MilestonesSection } from "@/components/contracts/milestones-section";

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

  const { data: milestones } = await supabase
    .from("contract_milestones")
    .select("*")
    .eq("contract_id", id)
    .order("sort_order", { ascending: true });

  const { data: deliverables } = await supabase
    .from("attachments")
    .select("*")
    .eq("kind", "deliverable")
    .eq("contract_id", id)
    .order("created_at", { ascending: true });

  const otherId =
    contract.client_id === user.id ? contract.freelancer_id : contract.client_id;

  const { data: otherProfile } = await supabase
    .from("profiles")
    .select(
      "id, full_name, headline, avatar_url, paystack_recipient_code, account_number"
    )
    .eq("id", otherId)
    .single();

  const { data: myReview } = await supabase
    .from("reviews")
    .select("rating, comment")
    .eq("contract_id", id)
    .eq("reviewer_id", user.id)
    .maybeSingle();

  const criteriaAccepted =
    contract.criteria_status === "accepted" ||
    (contract.criteria_accepted_by_client &&
      contract.criteria_accepted_by_freelancer);

  const isClient = contract.client_id === user.id;
  const isFreelancer = contract.freelancer_id === user.id;
  const milestoneList = milestones || [];
  const useMilestones = milestoneList.length > 0;

  return (
    <Suspense
      fallback={
        <div className="p-6 text-sm text-gray-500">Loading contract…</div>
      }
    >
      <div className="space-y-6">
        <ContractDetailClient
          contract={contract}
          criteria={criteria || []}
          userId={user.id}
          otherProfile={otherProfile}
          hideFullPayment={useMilestones}
          initialDeliverables={deliverables || []}
        />
        <div className="mx-auto max-w-3xl">
          <MilestonesSection
            contractId={contract.id}
            contractAmount={Number(contract.amount)}
            currency={contract.currency || "NGN"}
            criteriaAccepted={!!criteriaAccepted}
            contractDisputed={
              contract.status === "disputed" || !!contract.disputed_at
            }
            userId={user.id}
            isClient={isClient}
            isFreelancer={isFreelancer}
            initialMilestones={milestoneList}
          />
        </div>
        {contract.status === "completed" && otherProfile && (
          <div className="mx-auto max-w-3xl">
            <ReviewForm
              contractId={contract.id}
              revieweeId={otherId}
              revieweeName={otherProfile.full_name || "the other party"}
              existing={myReview}
            />
          </div>
        )}
      </div>
    </Suspense>
  );
}
