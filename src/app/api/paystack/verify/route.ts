import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { notifyServer } from "@/lib/notify-server";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const reference = searchParams.get("reference") || searchParams.get("trxref");
  const contractIdParam = searchParams.get("contract_id");
  const milestoneIdParam = searchParams.get("milestone_id");

  const origin =
    process.env.NEXT_PUBLIC_SITE_URL || new URL(req.url).origin;

  const contractsListUrl = `${origin}/contracts`;

  if (!reference) {
    return NextResponse.redirect(`${contractsListUrl}?payment=missing_ref`);
  }

  const secretKey = process.env.PAYSTACK_SECRET_KEY;
  if (!secretKey) {
    return NextResponse.redirect(`${contractsListUrl}?payment=config_error`);
  }

  try {
    const verifyRes = await fetch(
      `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
      {
        headers: {
          Authorization: `Bearer ${secretKey}`,
        },
      }
    );

    const verifyData = await verifyRes.json();

    if (!verifyRes.ok || !verifyData?.status) {
      return NextResponse.redirect(`${contractsListUrl}?payment=failed`);
    }

    const tx = verifyData.data;
    if (tx.status !== "success") {
      return NextResponse.redirect(`${contractsListUrl}?payment=failed`);
    }

    const metaContractId =
      contractIdParam || tx.metadata?.contract_id || null;
    const metaMilestoneId =
      milestoneIdParam || tx.metadata?.milestone_id || null;

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    let query = supabase
      .from("contracts")
      .select(
        "id, client_id, freelancer_id, amount, currency, title, payment_status"
      );

    if (metaContractId) {
      query = query.eq("id", metaContractId);
    } else {
      query = query.eq("paystack_reference", reference);
    }

    const { data: contract } = await query.maybeSingle();

    if (!contract) {
      return NextResponse.redirect(`${contractsListUrl}?payment=not_found`);
    }

    if (user && contract.client_id !== user.id) {
      return NextResponse.redirect(`${contractsListUrl}?payment=forbidden`);
    }

    const symbol = (contract.currency || "NGN") === "NGN" ? "₦" : "$";

    // Milestone funding
    if (metaMilestoneId) {
      const { data: milestone } = await supabase
        .from("contract_milestones")
        .select("*")
        .eq("id", metaMilestoneId)
        .eq("contract_id", contract.id)
        .maybeSingle();

      if (!milestone) {
        return NextResponse.redirect(`${contractsListUrl}?payment=not_found`);
      }

      if (
        milestone.payment_status !== "escrowed" &&
        milestone.payment_status !== "released"
      ) {
        await supabase
          .from("contract_milestones")
          .update({
            payment_status: "escrowed",
            status: "active",
            paystack_reference: reference,
            updated_at: new Date().toISOString(),
          })
          .eq("id", milestone.id);

        await supabase.from("transactions").insert({
          contract_id: contract.id,
          user_id: contract.client_id,
          counterparty_id: contract.freelancer_id,
          type: "escrow_fund",
          amount: Number(milestone.amount),
          currency: contract.currency || "NGN",
          status: "completed",
          description: `Escrow funded for milestone “${milestone.title}”`,
          paystack_reference: reference,
          metadata: {
            milestone_id: milestone.id,
            paystack_amount: tx.amount,
            channel: tx.channel,
          },
        });

        await notifyServer(supabase, {
          userId: contract.freelancer_id,
          type: "escrow_funded",
          title: "Milestone funded",
          body: `“${milestone.title}” on “${contract.title}” is funded.`,
          data: {
            contract_id: contract.id,
            milestone_id: milestone.id,
          },
          link: `/contracts/${contract.id}`,
          emailTemplate: "escrow_funded",
          emailVars: {
            jobTitle: `${contract.title} (${milestone.title})`,
            amountLabel: `${symbol}${Number(milestone.amount).toLocaleString()}`,
          },
        });

        if (contract.payment_status !== "released") {
          await supabase
            .from("contracts")
            .update({
              status: "active",
              payment_status:
                contract.payment_status === "released"
                  ? "released"
                  : "escrowed",
              updated_at: new Date().toISOString(),
            })
            .eq("id", contract.id);
        }
      }

      return NextResponse.redirect(
        `${origin}/contracts/${contract.id}?payment=success&milestone=${milestone.id}`
      );
    }

    // Full-contract funding (legacy / no milestones)
    if (
      contract.payment_status !== "escrowed" &&
      contract.payment_status !== "released"
    ) {
      await supabase
        .from("contracts")
        .update({
          payment_status: "escrowed",
          paystack_reference: reference,
          paid_at: new Date().toISOString(),
          status: "active",
          updated_at: new Date().toISOString(),
        })
        .eq("id", contract.id);

      await supabase.from("transactions").insert({
        contract_id: contract.id,
        user_id: contract.client_id,
        counterparty_id: contract.freelancer_id,
        type: "escrow_fund",
        amount: Number(contract.amount),
        currency: contract.currency || "NGN",
        status: "completed",
        description: `Escrow funded for “${contract.title}”`,
        paystack_reference: reference,
        metadata: {
          paystack_amount: tx.amount,
          channel: tx.channel,
          paid_at: tx.paid_at,
        },
      });

      await notifyServer(supabase, {
        userId: contract.freelancer_id,
        type: "escrow_funded",
        title: "Escrow funded",
        body: `“${contract.title}” is funded. You can start work.`,
        data: { contract_id: contract.id },
        link: `/contracts/${contract.id}`,
        emailTemplate: "escrow_funded",
        emailVars: {
          jobTitle: contract.title || "your contract",
          amountLabel: `${symbol}${Number(contract.amount).toLocaleString()}`,
        },
      });
    }

    return NextResponse.redirect(
      `${origin}/contracts/${contract.id}?payment=success`
    );
  } catch (err) {
    console.error("Paystack verify error:", err);
    return NextResponse.redirect(`${contractsListUrl}?payment=error`);
  }
}
