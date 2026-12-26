import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const FEE_PERCENT = 10;

/**
 * Admin resolves a disputed contract.
 * resolution: "release_to_freelancer" | "refund_to_client" | "hold"
 */
export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { data: adminProfile } = await supabase
      .from("profiles")
      .select("is_admin")
      .eq("id", user.id)
      .maybeSingle();

    if (!adminProfile?.is_admin) {
      return NextResponse.json({ error: "Admin only" }, { status: 403 });
    }

    const body = await req.json();
    const contractId = body?.contractId as string | undefined;
    const resolution = body?.resolution as string | undefined;
    const adminNotes = (body?.adminNotes as string | undefined) || null;

    if (!contractId || !resolution) {
      return NextResponse.json(
        { error: "contractId and resolution required" },
        { status: 400 }
      );
    }

    if (
      !["release_to_freelancer", "refund_to_client", "hold"].includes(resolution)
    ) {
      return NextResponse.json({ error: "Invalid resolution" }, { status: 400 });
    }

    const { data: contract, error } = await supabase
      .from("contracts")
      .select("*")
      .eq("id", contractId)
      .single();

    if (error || !contract) {
      return NextResponse.json({ error: "Contract not found" }, { status: 404 });
    }

    if (contract.status !== "disputed" && resolution !== "hold") {
      return NextResponse.json(
        { error: "Contract is not in disputed status" },
        { status: 400 }
      );
    }

    const now = new Date().toISOString();
    const amount = Number(contract.amount);
    const fee = Math.round(amount * (FEE_PERCENT / 100) * 100) / 100;
    const payout = Math.round((amount - fee) * 100) / 100;
    const currency = contract.currency || "NGN";

    if (resolution === "hold") {
      await supabase
        .from("contracts")
        .update({
          admin_notes: adminNotes,
          dispute_resolution: "hold",
          updated_at: now,
        })
        .eq("id", contractId);

      return NextResponse.json({ ok: true, resolution: "hold" });
    }

    if (resolution === "release_to_freelancer") {
      if (contract.payment_status !== "escrowed") {
        return NextResponse.json(
          { error: "No escrowed funds to release" },
          { status: 400 }
        );
      }

      await supabase
        .from("contracts")
        .update({
          payment_status: "released",
          status: "completed",
          platform_fee_percent: FEE_PERCENT,
          platform_fee_amount: fee,
          freelancer_payout_amount: payout,
          released_at: now,
          completed_at: now,
          dispute_resolution: "release_to_freelancer",
          dispute_resolved_at: now,
          dispute_resolved_by: user.id,
          admin_notes: adminNotes,
          updated_at: now,
        })
        .eq("id", contractId);

      const { data: prof } = await supabase
        .from("profiles")
        .select("total_earnings, jobs_completed")
        .eq("id", contract.freelancer_id)
        .single();

      if (prof) {
        await supabase
          .from("profiles")
          .update({
            total_earnings: Number(prof.total_earnings || 0) + payout,
            jobs_completed: Number(prof.jobs_completed || 0) + 1,
          })
          .eq("id", contract.freelancer_id);
      }

      await supabase.from("transactions").insert([
        {
          contract_id: contract.id,
          user_id: contract.freelancer_id,
          counterparty_id: contract.client_id,
          type: "payout",
          amount: payout,
          currency,
          status: "pending",
          description: `Dispute resolved: payout for “${contract.title}”`,
          metadata: { dispute_resolution: "release_to_freelancer", admin: user.id },
        },
        {
          contract_id: contract.id,
          user_id: contract.client_id,
          counterparty_id: contract.freelancer_id,
          type: "platform_fee",
          amount: fee,
          currency,
          status: "completed",
          description: `Platform fee after dispute on “${contract.title}”`,
          metadata: { dispute_resolution: "release_to_freelancer" },
        },
      ]);

      await supabase.rpc("create_notification", {
        p_user_id: contract.freelancer_id,
        p_type: "payment_released",
        p_title: "Dispute resolved in your favor",
        p_body: `Payment for “${contract.title}” was released after review.`,
        p_data: { contract_id: contract.id },
        p_link: `/contracts/${contract.id}`,
      });

      await supabase.rpc("create_notification", {
        p_user_id: contract.client_id,
        p_type: "general",
        p_title: "Dispute resolved",
        p_body: `“${contract.title}” was resolved with release to the freelancer.`,
        p_data: { contract_id: contract.id },
        p_link: `/contracts/${contract.id}`,
      });

      return NextResponse.json({ ok: true, resolution, payout, fee });
    }

    // refund_to_client — mark refunded; actual Paystack refund is manual for now
    await supabase
      .from("contracts")
      .update({
        payment_status: "refunded",
        status: "cancelled",
        dispute_resolution: "refund_to_client",
        dispute_resolved_at: now,
        dispute_resolved_by: user.id,
        admin_notes: adminNotes,
        updated_at: now,
      })
      .eq("id", contractId);

    await supabase.from("transactions").insert({
      contract_id: contract.id,
      user_id: contract.client_id,
      counterparty_id: contract.freelancer_id,
      type: "refund",
      amount: amount,
      currency,
      status: "pending",
      description: `Dispute resolved: refund for “${contract.title}”`,
      metadata: { dispute_resolution: "refund_to_client", admin: user.id },
    });

    await supabase.rpc("create_notification", {
      p_user_id: contract.client_id,
      p_type: "general",
      p_title: "Dispute resolved — refund",
      p_body: `“${contract.title}” was resolved with a refund to you. Processing may take a few days.`,
      p_data: { contract_id: contract.id },
      p_link: `/contracts/${contract.id}`,
    });

    await supabase.rpc("create_notification", {
      p_user_id: contract.freelancer_id,
      p_type: "general",
      p_title: "Dispute resolved",
      p_body: `“${contract.title}” was resolved with a refund to the client.`,
      p_data: { contract_id: contract.id },
      p_link: `/contracts/${contract.id}`,
    });

    return NextResponse.json({ ok: true, resolution: "refund_to_client" });
  } catch (err) {
    console.error("Dispute resolve error:", err);
    return NextResponse.json({ error: "Failed to resolve" }, { status: 500 });
  }
}
