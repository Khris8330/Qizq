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

    const { data: adminProfile } = await supabase
      .from("profiles")
      .select("is_admin")
      .eq("id", user.id)
      .maybeSingle();

    if (!adminProfile?.is_admin) {
      return NextResponse.json({ error: "Admin only" }, { status: 403 });
    }

    const body = await req.json();
    const userId = body?.userId as string | undefined;
    if (!userId) {
      return NextResponse.json({ error: "userId required" }, { status: 400 });
    }

    if (userId === user.id && body.is_admin === false) {
      return NextResponse.json(
        { error: "You cannot revoke your own admin access" },
        { status: 400 }
      );
    }

    const patch: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };
    if (typeof body.is_admin === "boolean") patch.is_admin = body.is_admin;
    if (typeof body.is_verified === "boolean")
      patch.is_verified = body.is_verified;

    if (Object.keys(patch).length <= 1) {
      return NextResponse.json({ error: "Nothing to update" }, { status: 400 });
    }

    const { data: updated, error } = await supabase
      .from("profiles")
      .update(patch)
      .eq("id", userId)
      .select("id, is_admin, is_verified")
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    if (!updated) {
      return NextResponse.json(
        {
          error:
            "Update blocked by database permissions. Run the admin profile SQL policy in Supabase.",
        },
        { status: 403 }
      );
    }

    return NextResponse.json({
      ok: true,
      is_admin: updated.is_admin,
      is_verified: updated.is_verified,
    });
  } catch (err) {
    console.error("Admin users error:", err);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
