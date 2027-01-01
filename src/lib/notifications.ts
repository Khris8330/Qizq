import { createClient } from "@/lib/supabase/client";

export type NotificationType =
  | "proposal_received"
  | "proposal_update"
  | "hired"
  | "escrow_funded"
  | "submitted_for_review"
  | "payment_released"
  | "dispute_opened"
  | "dispute_resolved"
  | "criteria_proposed"
  | "criteria_accepted"
  | "general";

export type EmailTemplateKey =
  | "hired"
  | "escrow_funded"
  | "submitted_for_review"
  | "payment_released"
  | "dispute_opened"
  | "dispute_resolved";

/**
 * Create an in-app notification for a user.
 * Uses a SECURITY DEFINER RPC so any authenticated user can notify a counterparty.
 * Optionally triggers a server email via /api/notify when emailTemplate is set.
 */
export async function notifyUser(opts: {
  userId: string;
  type: NotificationType | string;
  title: string;
  body?: string;
  link?: string;
  data?: Record<string, unknown>;
  emailTemplate?: EmailTemplateKey;
  emailVars?: {
    jobTitle?: string;
    amountLabel?: string;
    extraNote?: string;
  };
}) {
  const supabase = createClient();
  const { error } = await supabase.rpc("create_notification", {
    p_user_id: opts.userId,
    p_type: opts.type,
    p_title: opts.title,
    p_body: opts.body ?? null,
    p_data: opts.data ?? {},
    p_link: opts.link ?? null,
  });
  if (error) {
    console.error("notifyUser failed:", error.message);
  }

  if (opts.emailTemplate) {
    try {
      await fetch("/api/notify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: opts.userId,
          type: opts.type,
          title: opts.title,
          body: opts.body,
          link: opts.link,
          data: opts.data,
          emailTemplate: opts.emailTemplate,
          emailVars: opts.emailVars,
          emailOnly: true,
        }),
      });
    } catch (err) {
      console.error("notifyUser email trigger failed:", err);
    }
  }
}
