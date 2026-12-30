import { getUserEmailById } from "@/lib/supabase/admin";
import {
  sendTemplateEmail,
  type EmailTemplateKey,
  type EmailTemplateVars,
} from "@/lib/email";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type SupabaseLike = any;

export type NotifyServerOpts = {
  userId: string;
  type: string;
  title: string;
  body?: string;
  link?: string;
  data?: Record<string, unknown>;
  /** If set, also send this email template to the user */
  emailTemplate?: EmailTemplateKey;
  emailVars?: EmailTemplateVars;
};

/**
 * In-app notification (RPC) + optional Resend email.
 * Safe to call from API routes and server helpers.
 */
export async function notifyServer(
  supabase: SupabaseLike,
  opts: NotifyServerOpts
) {
  try {
    await supabase.rpc("create_notification", {
      p_user_id: opts.userId,
      p_type: opts.type,
      p_title: opts.title,
      p_body: opts.body ?? null,
      p_data: opts.data ?? {},
      p_link: opts.link ?? null,
    });
  } catch (err) {
    console.error("notifyServer RPC:", err);
  }

  if (!opts.emailTemplate) return;

  const email = await getUserEmailById(opts.userId);
  if (!email) {
    console.warn("notifyServer: no email for", opts.userId);
    return;
  }

  await sendTemplateEmail({
    to: email,
    template: opts.emailTemplate,
    vars: {
      linkPath: opts.link,
      ...opts.emailVars,
    },
  });
}
