import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const contractId = body?.contractId as string | undefined;
    const milestoneId = body?.milestoneId as string | undefined;

    if (!contractId) {
      return NextResponse.json({ error: "contractId is required" }, { status: 400 });
    }

    const { data: contract, error: contractError } = await supabase
      .from("contracts")
      .select("id, title, amount, currency, client_id, payment_status, status")
      .eq("id", contractId)
      .single();

    if (contractError || !contract) {
      return NextResponse.json({ error: "Contract not found" }, { status: 404 });
    }

    if (contract.client_id !== user.id) {
      return NextResponse.json(
        { error: "Only the client can fund this contract" },
        { status: 403 }
      );
    }

    let amount = Number(contract.amount);
    let payLabel = contract.title;
    let milestone: {
      id: string;
      title: string;
      amount: number;
      payment_status: string;
    } | null = null;

    if (milestoneId) {
      const { data: ms, error: msErr } = await supabase
        .from("contract_milestones")
        .select("id, title, amount, payment_status, contract_id")
        .eq("id", milestoneId)
        .single();

      if (msErr || !ms || ms.contract_id !== contractId) {
        return NextResponse.json({ error: "Milestone not found" }, { status: 404 });
      }

      if (ms.payment_status === "escrowed" || ms.payment_status === "released") {
        return NextResponse.json(
          { error: "This milestone is already funded" },
          { status: 400 }
        );
      }

      amount = Number(ms.amount);
      payLabel = `${contract.title} · ${ms.title}`;
      milestone = {
        id: ms.id,
        title: ms.title,
        amount,
        payment_status: ms.payment_status,
      };
    } else {
      // Full-contract fund only when no milestones, or as legacy path
      const { count } = await supabase
        .from("contract_milestones")
        .select("id", { count: "exact", head: true })
        .eq("contract_id", contractId);

      if ((count || 0) > 0) {
        return NextResponse.json(
          {
            error:
              "This contract uses milestones. Fund each milestone separately.",
          },
          { status: 400 }
        );
      }

      if (
        contract.payment_status === "escrowed" ||
        contract.payment_status === "released"
      ) {
        return NextResponse.json(
          { error: "This contract is already funded" },
          { status: 400 }
        );
      }
    }

    if (!amount || amount <= 0) {
      return NextResponse.json({ error: "Invalid amount" }, { status: 400 });
    }

    const secretKey = process.env.PAYSTACK_SECRET_KEY;
    if (!secretKey) {
      return NextResponse.json(
        { error: "Paystack is not configured" },
        { status: 500 }
      );
    }

    const currency = (contract.currency || "NGN").toUpperCase();
    const amountInMinor = Math.round(amount * 100);

    const origin =
      req.headers.get("origin") ||
      process.env.NEXT_PUBLIC_SITE_URL ||
      "http://localhost:3000";

    const reference = milestone
      ? `qizq_ms_${milestone.id.replace(/-/g, "").slice(0, 10)}_${Date.now()}`
      : `qizq_${contract.id.replace(/-/g, "").slice(0, 12)}_${Date.now()}`;

    const callbackQs = milestone
      ? `contract_id=${contract.id}&milestone_id=${milestone.id}`
      : `contract_id=${contract.id}`;

    const paystackRes = await fetch(
      "https://api.paystack.co/transaction/initialize",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${secretKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: user.email,
          amount: amountInMinor,
          currency,
          reference,
          callback_url: `${origin}/api/paystack/verify?${callbackQs}`,
          metadata: {
            contract_id: contract.id,
            milestone_id: milestone?.id || null,
            client_id: user.id,
            title: payLabel,
          },
        }),
      }
    );

    const paystackData = await paystackRes.json();

    if (!paystackRes.ok || !paystackData?.status) {
      return NextResponse.json(
        {
          error:
            paystackData?.message ||
            "Failed to initialize payment with Paystack",
        },
        { status: 502 }
      );
    }

    if (milestone) {
      await supabase
        .from("contract_milestones")
        .update({
          paystack_reference: reference,
          updated_at: new Date().toISOString(),
        })
        .eq("id", milestone.id);
    } else {
      await supabase
        .from("contracts")
        .update({
          paystack_reference: reference,
          updated_at: new Date().toISOString(),
        })
        .eq("id", contract.id);
    }

    return NextResponse.json({
      authorization_url: paystackData.data.authorization_url,
      access_code: paystackData.data.access_code,
      reference: paystackData.data.reference,
    });
  } catch (err) {
    console.error("Paystack initialize error:", err);
    return NextResponse.json(
      { error: "Something went wrong initializing payment" },
      { status: 500 }
    );
  }
}
