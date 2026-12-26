import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

/**
 * Cron: auto-release contracts past review_deadline when still escrowed and not disputed.
 * Vercel Cron hits GET hourly. Protect with CRON_SECRET when set.
 */
export async function POST(req: NextRequest) {
  const authHeader = req.headers.get("authorization") || "";
  const cronHeader = req.headers.get("x-vercel-cron");
  const secret = authHeader.replace(/^Bearer\s+/i, "");
  const expected = process.env.CRON_SECRET;

  // Allow Vercel Cron, or Bearer CRON_SECRET when configured
  if (expected && secret !== expected && !cronHeader) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!serviceKey) {
    return NextResponse.json(
      { error: "SUPABASE_SERVICE_ROLE_KEY not set — skip auto-release" },
      { status: 500 }
    );
  }

  const supabase = createClient(url, serviceKey);
  const now = new Date().toISOString();

  const { data: due, error } = await supabase
    .from("contracts")
    .select(
      "id, client_id, freelancer_id, amount, currency, title, payment_status"
    )
    .eq("status", "delivered")
    .eq("payment_status", "escrowed")
    .is("disputed_at", null)
    .lte("review_deadline", now);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const results: { id: string; ok: boolean; error?: string }[] = [];

  for (const c of due || []) {
    const amount = Number(c.amount);
    const fee = Math.round(amount * 0.1 * 100) / 100;
    const payout = Math.round((amount - fee) * 100) / 100;
    const currency = c.currency || "NGN";

    const { error: upErr } = await supabase
      .from("contracts")
      .update({
        payment_status: "released",
        status: "completed",
        platform_fee_percent: 10,
        platform_fee_amount: fee,
        freelancer_payout_amount: payout,
        released_at: now,
        completed_at: now,
        updated_at: now,
      })
      .eq("id", c.id);

    if (!upErr) {
      const { data: prof } = await supabase
        .from("profiles")
        .select("total_earnings, jobs_completed")
        .eq("id", c.freelancer_id)
        .single();

      if (prof) {
        await supabase
          .from("profiles")
          .update({
            total_earnings: Number(prof.total_earnings || 0) + payout,
            jobs_completed: Number(prof.jobs_completed || 0) + 1,
          })
          .eq("id", c.freelancer_id);
      }

      await supabase.from("transactions").insert([
        {
          contract_id: c.id,
          user_id: c.freelancer_id,
          counterparty_id: c.client_id,
          type: "payout",
          amount: payout,
          currency,
          status: "pending",
          description: `Auto-release payout for “${c.title}”`,
          metadata: { auto_release: true, platform_fee: fee, gross: amount },
        },
        {
          contract_id: c.id,
          user_id: c.client_id,
          counterparty_id: c.freelancer_id,
          type: "platform_fee",
          amount: fee,
          currency,
          status: "completed",
          description: `Platform fee (10%) on “${c.title}” (auto-release)`,
          metadata: { auto_release: true, payout },
        },
      ]);

      await supabase.rpc("create_notification", {
        p_user_id: c.freelancer_id,
        p_type: "payment_released",
        p_title: "Payment auto-released",
        p_body: `Review window ended. Payment for “${c.title}” was released to you.`,
        p_data: { contract_id: c.id, auto_release: true },
        p_link: `/contracts/${c.id}/receipt`,
      });

      await supabase.rpc("create_notification", {
        p_user_id: c.client_id,
        p_type: "general",
        p_title: "Review window ended",
        p_body: `Payment for “${c.title}” was released after the 2-day review window.`,
        p_data: { contract_id: c.id, auto_release: true },
        p_link: `/contracts/${c.id}`,
      });
    }

    results.push({ id: c.id, ok: !upErr, error: upErr?.message });
  }

  return NextResponse.json({ processed: results.length, results });
}

export async function GET(req: NextRequest) {
  return POST(req);
}
