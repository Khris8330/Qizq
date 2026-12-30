"use client";

import { useRef, useState } from "react";
import {
  AttachmentKind,
  AttachmentRow,
  formatBytes,
  getSignedAttachmentUrl,
  insertAttachmentRow,
  uploadAttachmentFile,
  validateAttachmentFile,
} from "@/lib/attachments";
import { Button } from "@/components/ui/button";
import { FileText, Loader2, Paperclip, Trash2, Download } from "lucide-react";

type Props = {
  kind: AttachmentKind;
  entityId: string;
  userId: string;
  /** Extra ids for metadata row */
  contractId?: string;
  conversationId?: string;
  messageId?: string;
  proposalId?: string;
  initialFiles?: AttachmentRow[];
  /** When true, only list + download (no upload) */
  readOnly?: boolean;
  maxFiles?: number;
  onChange?: (files: AttachmentRow[]) => void;
  label?: string;
};

export function FileUploader({
  kind,
  entityId,
  userId,
  contractId,
  conversationId,
  messageId,
  proposalId,
  initialFiles = [],
  readOnly = false,
  maxFiles = 5,
  onChange,
  label = "Attachments",
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<AttachmentRow[]>(initialFiles);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handlePick(e: React.ChangeEvent<HTMLInputElement>) {
    const list = e.target.files;
    if (!list?.length) return;
    setError(null);

    if (files.length + list.length > maxFiles) {
      setError(`Maximum ${maxFiles} files`);
      e.target.value = "";
      return;
    }

    setBusy(true);
    const next = [...files];

    for (const file of Array.from(list)) {
      const v = validateAttachmentFile(file);
      if (v) {
        setError(v);
        continue;
      }

      const { path, error: upErr } = await uploadAttachmentFile({
        file,
        kind,
        entityId,
        userId,
      });
      if (upErr || !path) {
        setError(upErr || "Upload failed");
        continue;
      }

      const { data, error: rowErr } = await insertAttachmentRow({
        kind,
        uploaderId: userId,
        storagePath: path,
        fileName: file.name,
        mimeType: file.type,
        sizeBytes: file.size,
        contractId: contractId || (kind === "deliverable" ? entityId : null),
        conversationId:
          conversationId || (kind === "message" ? entityId : null),
        messageId: messageId || null,
        proposalId: proposalId || (kind === "proposal" ? entityId : null),
      });

      if (rowErr || !data) {
        setError(rowErr || "Could not save file record");
        continue;
      }
      next.push(data);
    }

    setFiles(next);
    onChange?.(next);
    setBusy(false);
    e.target.value = "";
  }

  async function download(row: AttachmentRow) {
    const url = await getSignedAttachmentUrl(row.storage_path);
    if (!url) {
      setError("Could not create download link");
      return;
    }
    window.open(url, "_blank", "noopener,noreferrer");
  }

  async function remove(row: AttachmentRow) {
    if (readOnly || row.uploader_id !== userId) return;
    setBusy(true);
    setError(null);
    const { createClient } = await import("@/lib/supabase/client");
    const supabase = createClient();
    await supabase.storage.from("giggi-attachments").remove([row.storage_path]);
    await supabase.from("attachments").delete().eq("id", row.id);
    const next = files.filter((f) => f.id !== row.id);
    setFiles(next);
    onChange?.(next);
    setBusy(false);
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium text-gray-700">{label}</p>
        {!readOnly && (
          <>
            <input
              ref={inputRef}
              type="file"
              className="hidden"
              multiple
              accept=".pdf,.jpg,.jpeg,.png,.webp,.gif,.zip,.doc,.docx,.txt,.xls,.xlsx"
              onChange={handlePick}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busy || files.length >= maxFiles}
              onClick={() => inputRef.current?.click()}
            >
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Paperclip className="h-4 w-4" />
              )}
              Add files
            </Button>
          </>
        )}
      </div>
      <p className="text-xs text-gray-400">
        PDF, images, ZIP, Word, Excel, TXT — max 10 MB each, up to {maxFiles} files.
      </p>
      {error && (
        <p className="text-xs text-red-600">{error}</p>
      )}
      {files.length > 0 && (
        <ul className="space-y-1.5">
          {files.map((f) => (
            <li
              key={f.id}
              className="flex items-center gap-2 rounded-lg border border-gray-100 bg-gray-50 px-3 py-2 text-sm"
            >
              <FileText className="h-4 w-4 shrink-0 text-gray-400" />
              <span className="min-w-0 flex-1 truncate text-gray-800">
                {f.file_name}
                {f.size_bytes ? (
                  <span className="ml-1 text-xs text-gray-400">
                    ({formatBytes(f.size_bytes)})
                  </span>
                ) : null}
              </span>
              <button
                type="button"
                onClick={() => download(f)}
                className="text-brand hover:underline"
                title="Download"
              >
                <Download className="h-4 w-4" />
              </button>
              {!readOnly && f.uploader_id === userId && (
                <button
                  type="button"
                  onClick={() => remove(f)}
                  className="text-gray-400 hover:text-red-500"
                  title="Remove"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
