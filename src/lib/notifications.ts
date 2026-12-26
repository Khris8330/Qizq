import { createClient } from "@/lib/supabase/client";

export type NotificationType =
  | "proposal_received"
  | "proposal_update"
  | "hired"
  | "escrow_funded"
  | "submitted_for_review"
  | "payment_released"
  | "dispute_opened"
  | "criteria_proposed"
  | "criteria_accepted"
  | "general";

/**
 * Create an in-app notification for a user.
 * Uses a SECURITY DEFINER RPC so any authenticated user can notify a counterparty.
 */
export async function notifyUser(opts: {
  userId: string;
  type: NotificationType | string;
  title: string;
  body?: string;
  link?: string;
  data?: Record<string, unknown>;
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
}
