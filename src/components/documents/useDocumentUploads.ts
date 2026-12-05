"use client";

import { useState } from "react";
import type { DocumentCategory } from "@prisma/client";
import { postJson } from "@/lib/fetch-json";
import { MAX_UPLOAD_BYTES, isAllowedUploadType } from "@/lib/upload-rules";

export type UploadStage = "queued" | "uploading" | "confirming" | "done" | "error";
export type UploadItem = {
  id: string;
  file: File;
  stage: UploadStage;
  progress: number;
  error?: string;
  documentId?: string;
  /** True once the bytes reached storage, so a retry only has to confirm. */
  uploaded: boolean;
};

export type UploadOptions = { category: DocumentCategory; taxYear: string; customerId?: string; token?: string };

/** The problem with a file, or null when it may be uploaded. The server re-checks everything. */
function checkFile(file: File): string | null {
  if (!isAllowedUploadType(file.type)) return "Only PDF, JPG and PNG files can be uploaded.";
  if (file.size === 0) return "This file is empty.";
  if (file.size > MAX_UPLOAD_BYTES) return `This file is larger than ${MAX_UPLOAD_BYTES / (1024 * 1024)} MB.`;
  return null;
}

function putFile(url: string, file: File, onProgress: (percent: number) => void): Promise<string | null> {
  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("Content-Type", file.type);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => resolve(xhr.status >= 200 && xhr.status < 300 ? null : "The upload was rejected. Please try again.");
    xhr.onerror = () => resolve("Network problem during upload. Please try again.");
    xhr.send(file);
  });
}

/** Queue, upload (presigned PUT) and confirm files one at a time. `onFinished` runs after each batch. */
export function useDocumentUploads(options: UploadOptions, onFinished: () => void) {
  const [items, setItems] = useState<UploadItem[]>([]);
  const [rejected, setRejected] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const patch = (id: string, changes: Partial<UploadItem>) =>
    setItems((list) => list.map((item) => (item.id === id ? { ...item, ...changes } : item)));

  function addFiles(files: FileList | null) {
    if (!files) return;
    const accepted: UploadItem[] = [];
    const problems: string[] = [];
    for (const file of Array.from(files)) {
      const problem = checkFile(file);
      if (problem) problems.push(`${file.name}: ${problem}`);
      else accepted.push({ id: crypto.randomUUID(), file, stage: "queued", progress: 0, uploaded: false });
    }
    setRejected(problems);
    setItems((list) => [...list, ...accepted]);
  }

  async function confirm(item: UploadItem, documentId: string) {
    patch(item.id, { stage: "confirming", progress: 100 });
    const confirmed = options.token
      ? await postJson(`/api/guest/documents/${documentId}/confirm`, { token: options.token })
      : await postJson(`/api/documents/${documentId}/confirm`, {});
    if (confirmed.ok) patch(item.id, { stage: "done" });
    else patch(item.id, { stage: "error", error: confirmed.error });
  }

  async function uploadOne(item: UploadItem) {
    if (item.uploaded && item.documentId) return confirm(item, item.documentId);
    patch(item.id, { stage: "uploading", progress: 0, error: undefined });
    const issued = await postJson<{ documentId: string; uploadUrl: string }>(
      options.token ? "/api/guest/documents/upload-url" : "/api/documents/upload-url",
      {
        fileName: item.file.name,
        contentType: item.file.type,
        sizeBytes: item.file.size,
        category: options.category,
        ...(options.taxYear ? { taxYear: Number(options.taxYear) } : {}),
        ...(options.token ? { token: options.token } : {}),
        ...(options.customerId && !options.token ? { customerId: options.customerId } : {}),
      },
    );
    if (!issued.ok) return patch(item.id, { stage: "error", error: issued.error });

    const putError = await putFile(issued.data.uploadUrl, item.file, (progress) => patch(item.id, { progress }));
    if (putError) return patch(item.id, { stage: "error", error: putError });
    patch(item.id, { uploaded: true, documentId: issued.data.documentId });
    await confirm(item, issued.data.documentId);
  }

  async function uploadAll(targets: UploadItem[]) {
    setBusy(true);
    for (const item of targets) await uploadOne(item);
    setBusy(false);
    onFinished();
  }

  return {
    items,
    rejected,
    busy,
    queued: items.filter((i) => i.stage === "queued"),
    addFiles,
    uploadQueued: () => uploadAll(items.filter((i) => i.stage === "queued")),
    // Looked up at click time so a retry keeps its uploaded/documentId flags (no re-upload of a file that already arrived).
    retry: (id: string) => {
      const item = items.find((i) => i.id === id);
      if (item) void uploadAll([item]);
    },
    remove: (id: string) => setItems((list) => list.filter((i) => i.id !== id)),
    clearFinished: () => setItems((list) => list.filter((i) => i.stage !== "done")),
  };
}
