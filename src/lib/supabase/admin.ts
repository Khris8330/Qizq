import { createClient } from "@supabase/supabase-js";

/**
 * Service-role client for server-only tasks (e.g. looking up a user email).
 * Requires SUPABASE_SERVICE_ROLE_KEY in env. Never expose to the browser.
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    return null;
  }
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function getUserEmailById(userId: string): Promise<string | null> {
  const admin = createAdminClient();
  if (!admin) return null;
  const { data, error } = await admin.auth.admin.getUserById(userId);
  if (error || !data?.user?.email) {
    console.error("getUserEmailById:", error?.message || "no email");
    return null;
  }
  return data.user.email;
}
