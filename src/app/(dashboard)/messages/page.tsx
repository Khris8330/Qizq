import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { MessagesClient } from "./messages-client";

export default async function MessagesPage({
  searchParams,
}: {
  searchParams: Promise<{ with?: string; c?: string }>;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const params = await searchParams;

  // Load conversations where the user is a participant
  const { data: conversations } = await supabase
    .from("conversations")
    .select(
      `
      id,
      participant_1,
      participant_2,
      last_message_at,
      created_at
    `
    )
    .or(`participant_1.eq.${user.id},participant_2.eq.${user.id}`)
    .order("last_message_at", { ascending: false, nullsFirst: false });

  const convList = conversations || [];

  // Collect the other participant ids
  const otherIds = convList.map((c) =>
    c.participant_1 === user.id ? c.participant_2 : c.participant_1
  );

  // If starting a chat with someone new via ?with=
  if (params.with && !otherIds.includes(params.with)) {
    otherIds.push(params.with);
  }

  const { data: profiles } = otherIds.length
    ? await supabase
        .from("profiles")
        .select("id, full_name, avatar_url, headline")
        .in("id", otherIds)
    : { data: [] };

  const profileMap = Object.fromEntries(
    (profiles || []).map((p) => [p.id, p])
  );

  // Latest message per conversation (simple approach)
  const convIds = convList.map((c) => c.id);
  let lastMessages: Record<
    string,
    { content: string; created_at: string; sender_id: string; is_read: boolean }
  > = {};

  if (convIds.length) {
    const { data: msgs } = await supabase
      .from("messages")
      .select("conversation_id, content, created_at, sender_id, is_read")
      .in("conversation_id", convIds)
      .order("created_at", { ascending: false });

    for (const m of msgs || []) {
      if (!lastMessages[m.conversation_id]) {
        lastMessages[m.conversation_id] = m;
      }
    }
  }

  const enriched = convList.map((c) => {
    const otherId = c.participant_1 === user.id ? c.participant_2 : c.participant_1;
    return {
      id: c.id,
      other: profileMap[otherId] || {
        id: otherId,
        full_name: "User",
        avatar_url: null,
        headline: null,
      },
      last_message: lastMessages[c.id] || null,
      last_message_at: c.last_message_at,
    };
  });

  return (
    <MessagesClient
      userId={user.id}
      initialConversations={enriched}
      initialConversationId={params.c || null}
      startWithUserId={params.with || null}
      startWithProfile={params.with ? profileMap[params.with] || null : null}
    />
  );
}