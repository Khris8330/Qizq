import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { releaseEscrowPayout } from "@/lib/escrow/release-payout";

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { contractId } = await req.json();
    if (!contractId) {
      return NextResponse.json({ error: "contractId required" }, { status: 400 });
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
        { error: "Only the client can release payment" },
        { status: 403 }
      );
    }

    // Idempotent: already released → success, no second transfer
    if (
      contract.payment_status === "released" ||
      contract.status === "completed"
    ) {
      return NextResponse.json({
        ok: true,
        alreadyReleased: true,
        fee: contract.platform_fee_amount ?? null,
        payout: contract.freelancer_payout_amount ?? null,
        message: "Payment was already released for this contract.",
      });
    }

    // Block release while disputed
    if (contract.status === "disputed" || contract.disputed_at) {
      return NextResponse.json(
        {
          error:
            "This contract is in dispute. Payment cannot be released until the dispute is resolved.",
        },
        { status: 400 }
      );
    }

    if (contract.payment_status !== "escrowed") {
      return NextResponse.json(
        { error: "Payment must be in escrow before release" },
        { status: 400 }
      );
    }

    const allowedStatus = ["delivered", "active", "in_progress"];
    if (contract.status && !allowedStatus.includes(contract.status)) {
      return NextResponse.json(
        {
          error: `Cannot release while contract status is “${contract.status}”.`,
        },
        { status: 400 }
      );
    }

    const result = await releaseEscrowPayout(supabase, contract, {
      source: "client",
    });

    if (!result.ok) {
      const status =
        result.code === "no_bank"
          ? 400
          : result.code === "paystack_config"
            ? 500
            : 502;
      return NextResponse.json({ error: result.error }, { status });
    }

    if (result.alreadyReleased) {
      return NextResponse.json({
        ok: true,
        alreadyReleased: true,
        message:
          "Payment was already released by another process. No duplicate payout was applied in-app.",
      });
    }

    return NextResponse.json({
      ok: true,
      fee: result.fee,
      payout: result.payout,
      warning: result.softFail ? result.transferMessage : undefined,
      message: result.softFail
        ? "Contract marked released. Paystack transfer needs wallet balance / approval in live mode."
        : undefined,
      transfer: result.transfer || null,
    });
  } catch (err) {
    console.error("Release error:", err);
    return NextResponse.json({ error: "Release failed" }, { status: 500 });
  }
}
