import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const reference = searchParams.get("reference") || searchParams.get("trxref");
  const contractId = searchParams.get("contract_id");

  const origin =
    req.headers.get("origin") ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    new URL(req.url).origin;

  const contractsUrl = `${origin}/contracts`;

  if (!reference) {
    return NextResponse.redirect(`${contractsUrl}?payment=missing_ref`);
  }

  const secretKey = process.env.PAYSTACK_SECRET_KEY;
  if (!secretKey) {
    return NextResponse.redirect(`${contractsUrl}?payment=config_error`);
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
      return NextResponse.redirect(`${contractsUrl}?payment=failed`);
    }

    const tx = verifyData.data;
    if (tx.status !== "success") {
      return NextResponse.redirect(`${contractsUrl}?payment=failed`);
    }

    const metaContractId =
      contractId ||
      tx.metadata?.contract_id ||
      null;

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    // Find contract by reference or metadata id
    let query = supabase.from("contracts").select("id, client_id, payment_status");

    if (metaContractId) {
      query = query.eq("id", metaContractId);
    } else {
      query = query.eq("paystack_reference", reference);
    }

    const { data: contract } = await query.maybeSingle();

    if (!contract) {
      return NextResponse.redirect(`${contractsUrl}?payment=not_found`);
    }

    // Only the client (or webhook) should mark as paid; require login match when possible
    if (user && contract.client_id !== user.id) {
      return NextResponse.redirect(`${contractsUrl}?payment=forbidden`);
    }

    if (contract.payment_status !== "escrowed" && contract.payment_status !== "released") {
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
    }

    return NextResponse.redirect(`${contractsUrl}?payment=success`);
  } catch (err) {
    console.error("Paystack verify error:", err);
    return NextResponse.redirect(`${contractsUrl}?payment=error`);
  }
}
