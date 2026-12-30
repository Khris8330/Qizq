import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { notifyServer } from "@/lib/notify-server";
import { getUserEmailById } from "@/lib/supabase/admin";
import { sendTemplateEmail, type EmailTemplateKey } from "@/lib/email";

const ALLOWED_EMAIL: EmailTemplateKey[] = [
  "hired",
  "escrow_funded",
  "submitted_for_review",
  "payment_released",
  "dispute_opened",
];

/**
 * Authenticated endpoint so client UI can trigger notifications.
 * - Default: in-app + optional email (notifyServer)
 * - emailOnly: true (after client already created in-app) → email only
 */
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
    const userId = body?.userId as string | undefined;
    const type = (body?.type as string) || "general";
    const title = body?.title as string | undefined;
    const notifBody = body?.body as string | undefined;
    const link = body?.link as string | undefined;
    const data = (body?.data as Record<string, unknown>) || {};
    const emailTemplate = body?.emailTemplate as EmailTemplateKey | undefined;
    const emailVars = body?.emailVars as Record<string, string> | undefined;
    const emailOnly = !!body?.emailOnly;

    if (!userId || !title) {
      return NextResponse.json(
        { error: "userId and title required" },
        { status: 400 }
      );
    }

    if (userId === user.id) {
      return NextResponse.json(
        { error: "Cannot notify yourself via this endpoint" },
        { status: 400 }
      );
    }

    const template =
      emailTemplate && ALLOWED_EMAIL.includes(emailTemplate)
        ? emailTemplate
        : undefined;

    if (emailOnly) {
      if (!template) {
        return NextResponse.json({ ok: true, skipped: true });
      }
      const email = await getUserEmailById(userId);
      if (!email) {
        return NextResponse.json({ ok: false, reason: "no_email" });
      }
      await sendTemplateEmail({
        to: email,
        template,
        vars: { linkPath: link, ...emailVars },
      });
      return NextResponse.json({ ok: true });
    }

    await notifyServer(supabase, {
      userId,
      type,
      title,
      body: notifBody,
      link,
      data,
      emailTemplate: template,
      emailVars,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("api/notify:", err);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
