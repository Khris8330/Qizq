import { createClient } from "@/lib/supabase/client";

export const ATTACHMENT_BUCKET = "giggi-attachments";
export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024; // 10 MB

export const ALLOWED_ATTACHMENT_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "application/zip",
  "application/x-zip-compressed",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/plain",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
] as const;

export type AttachmentKind = "deliverable" | "message" | "proposal";

export type AttachmentRow = {
  id: string;
  kind: AttachmentKind;
  contract_id?: string | null;
  conversation_id?: string | null;
  message_id?: string | null;
  proposal_id?: string | null;
  uploader_id: string;
  storage_path: string;
  file_name: string;
  mime_type: string | null;
  size_bytes: number | null;
  created_at: string;
};

function safeFileName(name: string) {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120) || "file";
}

export function validateAttachmentFile(file: File): string | null {
  if (file.size > MAX_ATTACHMENT_BYTES) {
    return "File must be 10 MB or smaller";
  }
  if (
    file.type &&
    !ALLOWED_ATTACHMENT_TYPES.includes(
      file.type as (typeof ALLOWED_ATTACHMENT_TYPES)[number]
    )
  ) {
    // Some browsers send empty type for zip/docx — allow by extension fallback
    const ext = file.name.split(".").pop()?.toLowerCase();
    const okExt = [
      "pdf",
      "jpg",
      "jpeg",
      "png",
      "webp",
      "gif",
      "zip",
      "doc",
      "docx",
      "txt",
      "xls",
      "xlsx",
    ];
    if (!ext || !okExt.includes(ext)) {
      return "File type not allowed. Use PDF, images, ZIP, Word, Excel, or TXT.";
    }
  }
  return null;
}

export async function uploadAttachmentFile(opts: {
  file: File;
  kind: AttachmentKind;
  entityId: string;
  userId: string;
}): Promise<{ path: string; error: string | null }> {
  const err = validateAttachmentFile(opts.file);
  if (err) return { path: "", error: err };

  const supabase = createClient();
  const path = `${opts.kind}/${opts.entityId}/${opts.userId}/${Date.now()}-${safeFileName(opts.file.name)}`;

  const { error } = await supabase.storage
    .from(ATTACHMENT_BUCKET)
    .upload(path, opts.file, {
      contentType: opts.file.type || "application/octet-stream",
      upsert: false,
    });

  if (error) return { path: "", error: error.message };
  return { path, error: null };
}

export async function insertAttachmentRow(opts: {
  kind: AttachmentKind;
  uploaderId: string;
  storagePath: string;
  fileName: string;
  mimeType?: string | null;
  sizeBytes?: number | null;
  contractId?: string | null;
  conversationId?: string | null;
  messageId?: string | null;
  proposalId?: string | null;
}): Promise<{ data: AttachmentRow | null; error: string | null }> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("attachments")
    .insert({
      kind: opts.kind,
      uploader_id: opts.uploaderId,
      storage_path: opts.storagePath,
      file_name: opts.fileName,
      mime_type: opts.mimeType || null,
      size_bytes: opts.sizeBytes ?? null,
      contract_id: opts.contractId || null,
      conversation_id: opts.conversationId || null,
      message_id: opts.messageId || null,
      proposal_id: opts.proposalId || null,
    })
    .select("*")
    .single();

  if (error) return { data: null, error: error.message };
  return { data: data as AttachmentRow, error: null };
}

export async function getSignedAttachmentUrl(
  storagePath: string,
  expiresIn = 3600
): Promise<string | null> {
  const supabase = createClient();
  const { data, error } = await supabase.storage
    .from(ATTACHMENT_BUCKET)
    .createSignedUrl(storagePath, expiresIn);
  if (error || !data?.signedUrl) return null;
  return data.signedUrl;
}

export async function listContractDeliverables(
  contractId: string
): Promise<AttachmentRow[]> {
  const supabase = createClient();
  const { data } = await supabase
    .from("attachments")
    .select("*")
    .eq("kind", "deliverable")
    .eq("contract_id", contractId)
    .order("created_at", { ascending: true });
  return (data || []) as AttachmentRow[];
}

export function formatBytes(n: number | null | undefined) {
  if (!n || n <= 0) return "";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}
