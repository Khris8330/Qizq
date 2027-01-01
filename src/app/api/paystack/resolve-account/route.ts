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
    const accountNumber = String(body?.account_number || "").replace(/\D/g, "");
    const bankCode = String(body?.bank_code || "").trim();

    if (accountNumber.length !== 10) {
      return NextResponse.json(
        { error: "Account number must be 10 digits" },
        { status: 400 }
      );
    }
    if (!bankCode) {
      return NextResponse.json({ error: "Bank is required" }, { status: 400 });
    }

    const secretKey = process.env.PAYSTACK_SECRET_KEY;
    if (!secretKey) {
      return NextResponse.json(
        { error: "Paystack is not configured" },
        { status: 500 }
      );
    }

    const url = new URL("https://api.paystack.co/bank/resolve");
    url.searchParams.set("account_number", accountNumber);
    url.searchParams.set("bank_code", bankCode);

    const res = await fetch(url.toString(), {
      headers: { Authorization: `Bearer ${secretKey}` },
    });
    const data = await res.json();

    if (!res.ok || !data?.status) {
      return NextResponse.json(
        {
          error:
            data?.message ||
            "Could not resolve account. Check bank and account number.",
        },
        { status: 400 }
      );
    }

    return NextResponse.json({
      ok: true,
      account_number: data.data?.account_number || accountNumber,
      account_name: data.data?.account_name || "",
      bank_id: data.data?.bank_id,
    });
  } catch (err) {
    console.error("Resolve account error:", err);
    return NextResponse.json({ error: "Resolve failed" }, { status: 500 });
  }
}
