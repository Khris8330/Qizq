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

    if (contract.payment_status === "escrowed" || contract.payment_status === "released") {
      return NextResponse.json(
        { error: "This contract is already funded" },
        { status: 400 }
      );
    }

    const amount = Number(contract.amount);
    if (!amount || amount <= 0) {
      return NextResponse.json({ error: "Invalid contract amount" }, { status: 400 });
    }

    const secretKey = process.env.PAYSTACK_SECRET_KEY;
    if (!secretKey) {
      return NextResponse.json(
        { error: "Paystack is not configured" },
        { status: 500 }
      );
    }

    // Paystack amounts are in the smallest currency unit (kobo for NGN)
    const currency = (contract.currency || "NGN").toUpperCase();
    const amountInMinor = Math.round(amount * 100);

    const origin =
      req.headers.get("origin") ||
      process.env.NEXT_PUBLIC_SITE_URL ||
      "http://localhost:3000";

    const reference = `qizq_${contract.id.replace(/-/g, "").slice(0, 12)}_${Date.now()}`;

    const paystackRes = await fetch("https://api.paystack.co/transaction/initialize", {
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
        callback_url: `${origin}/api/paystack/verify?contract_id=${contract.id}`,
        metadata: {
          contract_id: contract.id,
          client_id: user.id,
          title: contract.title,
          custom_fields: [
            {
              display_name: "Contract",
              variable_name: "contract_title",
              value: contract.title,
            },
          ],
        },
      }),
    });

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

    // Store reference so we can match on verify
    await supabase
      .from("contracts")
      .update({
        paystack_reference: reference,
        updated_at: new Date().toISOString(),
      })
      .eq("id", contract.id);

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
