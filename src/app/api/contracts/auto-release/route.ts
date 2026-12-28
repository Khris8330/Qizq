import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { releaseEscrowPayout } from "@/lib/escrow/release-payout";

/**
 * Cron: auto-release contracts past review_deadline when still escrowed and not disputed.
 * Vercel Cron hits this daily (see vercel.json: 0 0 * * *).
 * Protect with CRON_SECRET when set; Vercel also sends x-vercel-cron.
 */
export async function POST(req: NextRequest) {
  const authHeader = req.headers.get("authorization") || "";
  const cronHeader = req.headers.get("x-vercel-cron");
  const secret = authHeader.replace(/^Bearer\s+/i, "");
  const expected = process.env.CRON_SECRET;

  // Require secret when configured; always allow official Vercel cron header
  if (expected) {
    if (secret !== expected && !cronHeader) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  } else if (process.env.NODE_ENV === "production" && !cronHeader) {
    // Production without CRON_SECRET: only accept Vercel cron header
    return NextResponse.json(
      { error: "Unauthorized — set CRON_SECRET or use Vercel Cron" },
      { status: 401 }
    );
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
      "id, client_id, freelancer_id, amount, currency, title, payment_status, status, disputed_at"
    )
    .eq("status", "delivered")
    .eq("payment_status", "escrowed")
    .is("disputed_at", null)
    .lte("review_deadline", now);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const results: {
    id: string;
    ok: boolean;
    error?: string;
    skipped?: string;
    softFail?: boolean;
  }[] = [];

  for (const c of due || []) {
    if (c.disputed_at || c.status === "disputed") {
      results.push({ id: c.id, ok: false, skipped: "disputed" });
      continue;
    }

    try {
      const result = await releaseEscrowPayout(supabase, c, { source: "auto" });

      if (!result.ok) {
        // Leave contract escrowed for retry on next cron (hard transfer / no bank)
        results.push({
          id: c.id,
          ok: false,
          error: result.error,
        });
        continue;
      }

      if (result.alreadyReleased) {
        results.push({ id: c.id, ok: true, skipped: "already_released" });
        continue;
      }

      results.push({
        id: c.id,
        ok: true,
        softFail: result.softFail || false,
        error: result.softFail ? result.transferMessage : undefined,
      });
    } catch (err) {
      console.error("Auto-release item error:", c.id, err);
      results.push({
        id: c.id,
        ok: false,
        error: err instanceof Error ? err.message : "unknown",
      });
    }
  }

  return NextResponse.json({
    processed: results.length,
    released: results.filter((r) => r.ok && !r.skipped).length,
    failed: results.filter((r) => !r.ok).length,
    results,
  });
}

export async function GET(req: NextRequest) {
  return POST(req);
}
