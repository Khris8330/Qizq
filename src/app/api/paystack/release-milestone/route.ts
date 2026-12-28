import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { releaseMilestonePayout } from "@/lib/escrow/release-milestone";

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { contractId, milestoneId } = await req.json();
    if (!contractId || !milestoneId) {
      return NextResponse.json(
        { error: "contractId and milestoneId required" },
        { status: 400 }
      );
    }

    const { data: contract, error } = await supabase
      .from("contracts")
      .select("*")
      .eq("id", contractId)
      .single();

    if (error || !contract) {
      return NextResponse.json({ error: "Contract not found" }, { status: 404 });
    }

    if (contract.client_id !== user.id) {
      return NextResponse.json(
        { error: "Only the client can release a milestone" },
        { status: 403 }
      );
    }

    if (contract.status === "disputed" || contract.disputed_at) {
      return NextResponse.json(
        { error: "Contract is in dispute" },
        { status: 400 }
      );
    }

    const { data: milestone } = await supabase
      .from("contract_milestones")
      .select("*")
      .eq("id", milestoneId)
      .eq("contract_id", contractId)
      .single();

    if (!milestone) {
      return NextResponse.json({ error: "Milestone not found" }, { status: 404 });
    }

    const result = await releaseMilestonePayout(supabase, contract, milestone, {
      source: "client",
    });

    if (!result.ok) {
      const status =
        result.code === "no_bank" || result.code === "not_escrowed"
          ? 400
          : result.code === "paystack_config"
            ? 500
            : 502;
      return NextResponse.json({ error: result.error }, { status });
    }

    return NextResponse.json({
      ok: true,
      fee: result.fee,
      payout: result.payout,
      alreadyReleased: result.alreadyReleased,
      contractCompleted: result.contractCompleted,
      warning: result.softFail ? result.transferMessage : undefined,
    });
  } catch (err) {
    console.error("Milestone release error:", err);
    return NextResponse.json({ error: "Release failed" }, { status: 500 });
  }
}
