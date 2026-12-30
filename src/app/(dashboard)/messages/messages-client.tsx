"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Loader2, MessageSquare, Paperclip, Send, FileText } from "lucide-react";
import {
  uploadAttachmentFile,
  insertAttachmentRow,
  getSignedAttachmentUrl,
  validateAttachmentFile,
} from "@/lib/attachments";

interface Profile {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
  headline: string | null;
}

interface ConversationItem {
  id: string;
  other: Profile;
  last_message: {
    content: string;
    created_at: string;
    sender_id: string;
    is_read: boolean;
  } | null;
  last_message_at: string | null;
}

interface Message {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string;
  is_read: boolean;
  created_at: string;
  attachment_path?: string | null;
}

interface Props {
  userId: string;
  initialConversations: ConversationItem[];
  initialConversationId: string | null;
  startWithUserId: string | null;
  startWithProfile: Profile | null;
}

export function MessagesClient({
  userId,
  initialConversations,
  initialConversationId,
  startWithUserId,
  startWithProfile,
}: Props) {
  const supabase = createClient();
  const [conversations, setConversations] =
    useState<ConversationItem[]>(initialConversations);
  const [activeId, setActiveId] = useState<string | null>(
    initialConversationId || initialConversations[0]?.id || null
  );
  const [messages, setMessages] = useState<Message[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [text, setText] = useState("");
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [sending, setSending] = useState(false);
  const [startingChat, setStartingChat] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const activeConv = conversations.find((c) => c.id === activeId) || null;

  useEffect(() => {
    if (!startWithUserId || startingChat) return;
    const existing = conversations.find((c) => c.other.id === startWithUserId);
    if (existing) {
      setActiveId(existing.id);
      return;
    }

    async function createConv() {
      setStartingChat(true);
      const { data, error } = await supabase
        .from("conversations")
        .insert({
          participant_1: userId,
          participant_2: startWithUserId,
        })
        .select("id, participant_1, participant_2, last_message_at, created_at")
        .single();

      if (!error && data) {
        const item: ConversationItem = {
          id: data.id,
          other: startWithProfile || {
            id: startWithUserId!,
            full_name: "User",
            avatar_url: null,
            headline: null,
          },
          last_message: null,
          last_message_at: null,
        };
        setConversations((prev) => [item, ...prev]);
        setActiveId(data.id);
      }
      setStartingChat(false);
    }

    createConv();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startWithUserId]);

  const loadMessages = useCallback(
    async (conversationId: string) => {
      setLoadingMessages(true);
      const { data } = await supabase
        .from("messages")
        .select("*")
        .eq("conversation_id", conversationId)
        .order("created_at", { ascending: true });

      setMessages(data || []);
      setLoadingMessages(false);

      await supabase
        .from("messages")
        .update({ is_read: true })
        .eq("conversation_id", conversationId)
        .neq("sender_id", userId)
        .eq("is_read", false);
    },
    [supabase, userId]
  );

  useEffect(() => {
    if (activeId) {
      loadMessages(activeId);
    } else {
      setMessages([]);
    }
  }, [activeId, loadMessages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    if (!activeId) return;

    const channel = supabase
      .channel(`messages:${activeId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `conversation_id=eq.${activeId}`,
        },
        (payload) => {
          const msg = payload.new as Message;
          setMessages((prev) => {
            if (prev.some((m) => m.id === msg.id)) return prev;
            return [...prev, msg];
          });

          setConversations((prev) =>
            prev.map((c) =>
              c.id === activeId
                ? {
                    ...c,
                    last_message: {
                      content: msg.content,
                      created_at: msg.created_at,
                      sender_id: msg.sender_id,
                      is_read: msg.is_read,
                    },
                    last_message_at: msg.created_at,
                  }
                : c
            )
          );

          if (msg.sender_id !== userId) {
            supabase
              .from("messages")
              .update({ is_read: true })
              .eq("id", msg.id)
              .then();
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [activeId, supabase, userId]);

  async function sendMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!activeId || sending) return;
    if (!text.trim() && !pendingFile) return;

    setSending(true);
    const content = text.trim() || (pendingFile ? `Attachment: ${pendingFile.name}` : "");
    setText("");
    const file = pendingFile;
    setPendingFile(null);

    let attachmentPath: string | null = null;
    if (file) {
      const v = validateAttachmentFile(file);
      if (v) {
        setSending(false);
        alert(v);
        return;
      }
      const up = await uploadAttachmentFile({
        file,
        kind: "message",
        entityId: activeId,
        userId,
      });
      if (up.error || !up.path) {
        setSending(false);
        alert(up.error || "Upload failed");
        return;
      }
      attachmentPath = up.path;
    }

    const { data, error } = await supabase
      .from("messages")
      .insert({
        conversation_id: activeId,
        sender_id: userId,
        content,
        attachment_path: attachmentPath,
      })
      .select("*")
      .single();

    if (!error && data) {
      if (attachmentPath && file) {
        await insertAttachmentRow({
          kind: "message",
          uploaderId: userId,
          storagePath: attachmentPath,
          fileName: file.name,
          mimeType: file.type,
          sizeBytes: file.size,
          conversationId: activeId,
          messageId: data.id,
        });
      }
      await supabase
        .from("conversations")
        .update({ last_message_at: new Date().toISOString() })
        .eq("id", activeId);

      setMessages((prev) => {
        if (prev.some((m) => m.id === data.id)) return prev;
        return [...prev, data];
      });
    }

    setSending(false);
  }

  function formatTime(iso: string) {
    const d = new Date(iso);
    const now = new Date();
    const sameDay =
      d.getDate() === now.getDate() &&
      d.getMonth() === now.getMonth() &&
      d.getFullYear() === now.getFullYear();
    if (sameDay) {
      return d.toLocaleTimeString(undefined, {
        hour: "numeric",
        minute: "2-digit",
      });
    }
    return d.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
    });
  }

  return (
    <div className="flex h-[calc(100vh-8rem)] overflow-hidden rounded-xl border border-gray-100 bg-white shadow-sm">
      <aside className="flex w-full flex-col border-r border-gray-100 sm:w-80">
        <div className="border-b border-gray-100 px-4 py-3">
          <h1 className="font-semibold text-gray-900">Messages</h1>
        </div>

        <div className="flex-1 overflow-y-auto">
          {conversations.length === 0 ? (
            <div className="p-6 text-center text-sm text-gray-500">
              <MessageSquare className="mx-auto h-8 w-8 text-gray-300" />
              <p className="mt-2">No conversations yet.</p>
              <p className="mt-1 text-xs">
                Message a freelancer from their profile to start chatting.
              </p>
            </div>
          ) : (
            conversations.map((c) => {
              const unread =
                c.last_message &&
                c.last_message.sender_id !== userId &&
                !c.last_message.is_read;
              return (
                <button
                  key={c.id}
                  onClick={() => setActiveId(c.id)}
                  className={cn(
                    "flex w-full items-start gap-3 border-b border-gray-50 px-4 py-3 text-left transition hover:bg-gray-50",
                    activeId === c.id && "bg-brand/5"
                  )}
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand/10 text-sm font-semibold text-brand">
                    {c.other.full_name?.[0]?.toUpperCase() || "U"}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p
                        className={cn(
                          "truncate text-sm",
                          unread ? "font-semibold text-gray-900" : "font-medium text-gray-800"
                        )}
                      >
                        {c.other.full_name || "User"}
                      </p>
                      {c.last_message_at && (
                        <span className="shrink-0 text-[10px] text-gray-400">
                          {formatTime(c.last_message_at)}
                        </span>
                      )}
                    </div>
                    <p
                      className={cn(
                        "mt-0.5 truncate text-xs",
                        unread ? "font-medium text-gray-700" : "text-gray-500"
                      )}
                    >
                      {c.last_message?.content || "No messages yet"}
                    </p>
                  </div>
                  {unread && (
                    <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand" />
                  )}
                </button>
              );
            })
          )}
        </div>
      </aside>

      <div className="hidden flex-1 flex-col sm:flex">
        {!activeConv ? (
          <div className="flex flex-1 items-center justify-center text-sm text-gray-400">
            Select a conversation
          </div>
        ) : (
          <>
            <div className="flex items-center gap-3 border-b border-gray-100 px-5 py-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-brand/10 text-sm font-semibold text-brand">
                {activeConv.other.full_name?.[0]?.toUpperCase() || "U"}
              </div>
              <div>
                <p className="text-sm font-semibold text-gray-900">
                  {activeConv.other.full_name || "User"}
                </p>
                {activeConv.other.headline && (
                  <p className="text-xs text-gray-500">{activeConv.other.headline}</p>
                )}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4">
              {loadingMessages ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="h-5 w-5 animate-spin text-gray-400" />
                </div>
              ) : messages.length === 0 ? (
                <p className="py-8 text-center text-sm text-gray-400">
                  No messages yet. Say hello!
                </p>
              ) : (
                <div className="space-y-3">
                  {messages.map((m) => {
                    const mine = m.sender_id === userId;
                    return (
                      <div
                        key={m.id}
                        className={cn("flex", mine ? "justify-end" : "justify-start")}
                      >
                        <div
                          className={cn(
                            "max-w-[75%] rounded-2xl px-4 py-2 text-sm",
                            mine
                              ? "rounded-br-md bg-brand text-white"
                              : "rounded-bl-md bg-gray-100 text-gray-900"
                          )}
                        >
                          <p className="whitespace-pre-wrap">{m.content}</p>
                          {m.attachment_path && (
                            <button
                              type="button"
                              className={cn(
                                "mt-1 inline-flex items-center gap-1 text-xs underline",
                                mine ? "text-white/90" : "text-brand"
                              )}
                              onClick={async () => {
                                const url = await getSignedAttachmentUrl(m.attachment_path!);
                                if (url) window.open(url, "_blank", "noopener,noreferrer");
                              }}
                            >
                              <FileText className="h-3 w-3" />
                              Download file
                            </button>
                          )}
                          <p
                            className={cn(
                              "mt-1 text-[10px]",
                              mine ? "text-white/70" : "text-gray-400"
                            )}
                          >
                            {formatTime(m.created_at)}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                  <div ref={bottomRef} />
                </div>
              )}
            </div>

            <form
              onSubmit={sendMessage}
              className="flex flex-col gap-1 border-t border-gray-100 px-4 py-3"
            >
              {pendingFile && (
                <p className="truncate px-1 text-xs text-gray-500">
                  Attached: {pendingFile.name}
                  <button
                    type="button"
                    className="ml-2 text-red-500"
                    onClick={() => setPendingFile(null)}
                  >
                    Remove
                  </button>
                </p>
              )}
              <div className="flex items-center gap-2">
                <label className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border border-gray-200 text-gray-500 hover:bg-gray-50">
                  <Paperclip className="h-4 w-4" />
                  <input
                    type="file"
                    className="hidden"
                    accept=".pdf,.jpg,.jpeg,.png,.webp,.gif,.zip,.doc,.docx,.txt,.xls,.xlsx"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) setPendingFile(f);
                      e.target.value = "";
                    }}
                  />
                </label>
                <input
                  type="text"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="Type a message..."
                  className="flex-1 rounded-full border border-gray-200 px-4 py-2.5 text-sm outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/20"
                />
                <Button
                  type="submit"
                  size="icon"
                  disabled={(!text.trim() && !pendingFile) || sending}
                  className="h-10 w-10 shrink-0 rounded-full"
                >
                  {sending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                </Button>
              </div>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
