import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

/**
 * Cron / scheduled job: auto-release contracts past review_deadline
 * when payment is escrowed and not disputed.
 * Secure with CRON_SECRET header.
 */
export async function POST(req: NextRequest) {
  const secret = req.headers.get("authorization")?.replace("Bearer ", "");
  if (process.env.CRON_SECRET && secret !== process.env.CRON_SECRET) {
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
    }

    results.push({ id: c.id, ok: !upErr, error: upErr?.message });
  }

  return NextResponse.json({ processed: results.length, results });
}

export async function GET(req: NextRequest) {
  return POST(req);
}
