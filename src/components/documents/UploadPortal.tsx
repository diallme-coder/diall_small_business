"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { DocumentCategory } from "@prisma/client";
import { Button, Card, Field, Select, Input, Notice } from "@/components/ui";
import { DISCLAIMERS } from "@/lib/disclaimers";
import { ACCEPTED_FILES_TEXT } from "@/lib/upload-rules";
import { DOCUMENT_CATEGORY } from "@/lib/status-display";
import { businessYear } from "@/lib/business-time";
import { MIN_TAX_YEAR, maxTaxYear } from "./tax-years";
import { useDocumentUploads } from "./useDocumentUploads";

function formatSize(bytes: number) {
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function UploadPortal({ customerId, token }: { customerId?: string; token?: string }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [category, setCategory] = useState<DocumentCategory>("W2");
  const [taxYear, setTaxYear] = useState("");
  const [dragging, setDragging] = useState(false);
  const uploads = useDocumentUploads({ category, taxYear, customerId, token }, () => router.refresh());
  const { items, queued, busy } = uploads;

  function addFiles(files: FileList | null) {
    uploads.addFiles(files);
    if (inputRef.current) inputRef.current.value = "";
  }

  return (
    <Card className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="doc-category" label="What are you uploading?" required>
          <Select id="doc-category" value={category} onChange={(e) => setCategory(e.target.value as DocumentCategory)}>
            {Object.entries(DOCUMENT_CATEGORY).map(([value, { label }]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </Select>
        </Field>
        <Field id="doc-year" label="Tax year (optional)">
          <Input id="doc-year" type="number" inputMode="numeric" min={MIN_TAX_YEAR} max={maxTaxYear()} placeholder={String(businessYear() - 1)} value={taxYear} onChange={(e) => setTaxYear(e.target.value)} />
        </Field>
      </div>

      <label
        htmlFor="doc-files"
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); addFiles(e.dataTransfer.files); }}
        className={`block cursor-pointer rounded-xl border-2 border-dashed p-8 text-center focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-signal ${dragging ? "border-signal bg-mist" : "border-line-strong"}`}
      >
        <span className="block font-semibold text-ink">Choose files or drag them here</span>
        <span className="mt-1 block text-sm text-ink-muted">{ACCEPTED_FILES_TEXT}</span>
        <input
          ref={inputRef}
          id="doc-files"
          type="file"
          multiple
          accept="application/pdf,image/jpeg,image/png,.pdf,.jpg,.jpeg,.png"
          className="sr-only"
          onChange={(e) => addFiles(e.target.files)}
        />
      </label>

      {uploads.rejected.length > 0 && (
        <Notice tone="danger">
          <ul className="list-disc pl-5">{uploads.rejected.map((message) => <li key={message}>{message}</li>)}</ul>
        </Notice>
      )}

      {items.length > 0 && (
        <ul className="divide-y divide-line rounded-lg border border-line" aria-live="polite">
          {items.map((item) => (
            <li key={item.id} className="space-y-2 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="min-w-0 break-all text-sm font-medium text-ink">
                  {item.file.name} <span className="font-normal text-ink-muted">({formatSize(item.file.size)})</span>
                </p>
                <div className="flex items-center gap-2 text-sm">
                  {item.stage === "queued" && <span className="text-ink-muted">Ready</span>}
                  {item.stage === "uploading" && <span className="text-ink-muted">Uploading {item.progress}%</span>}
                  {item.stage === "confirming" && <span className="text-ink-muted">Finishing…</span>}
                  {item.stage === "done" && <span className="font-semibold text-green-800">Uploaded</span>}
                  {item.stage === "error" && <Button size="sm" variant="secondary" disabled={busy} onClick={() => uploads.retry(item.id)}>Retry</Button>}
                  {(item.stage === "queued" || item.stage === "error") && (
                    <Button size="sm" variant="ghost" disabled={busy} onClick={() => uploads.remove(item.id)}>Remove</Button>
                  )}
                </div>
              </div>
              {(item.stage === "uploading" || item.stage === "confirming") && (
                <progress className="h-2 w-full" max={100} value={item.progress} aria-label={`Upload progress for ${item.file.name}`} />
              )}
              {item.error && <p role="alert" className="text-sm font-medium text-red-700">{item.error}</p>}
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <Button disabled={busy || queued.length === 0} onClick={() => void uploads.uploadQueued()}>
          {busy ? "Uploading…" : queued.length === 0 ? "Upload files" : `Upload ${queued.length} ${queued.length === 1 ? "file" : "files"}`}
        </Button>
        {items.some((i) => i.stage === "done") && (
          <Button variant="ghost" disabled={busy} onClick={uploads.clearFinished}>Clear finished</Button>
        )}
      </div>

      <p className="text-sm text-ink-muted">{DISCLAIMERS.documents}</p>
    </Card>
  );
}
