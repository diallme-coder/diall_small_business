"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Button, Field, Input, Notice } from "@/components/ui";
import { postJson } from "@/lib/fetch-json";
import { MAX_UPLOAD_BYTES } from "@/lib/upload-rules";

function put(url: string, file: File, onProgress: (p: number) => void): Promise<string | null> {
  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("Content-Type", "application/pdf");
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => resolve(xhr.status >= 200 && xhr.status < 300 ? null : "The upload was rejected. Please try again.");
    xhr.onerror = () => resolve("Network problem during upload. Please try again.");
    xhr.send(file);
  });
}

/** Admins add a fillable PDF; its fields are read automatically, then they set labels and prefills. */
export function TemplateUploader() {
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [password, setPassword] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (!file) return setError("Choose a PDF file.");
    if (file.type !== "application/pdf") return setError("Only PDF files can be form templates.");
    if (file.size > MAX_UPLOAD_BYTES) return setError("PDFs can be up to 15 MB.");
    setProgress(0);
    const issued = await postJson<{ templateId: string; uploadUrl: string }>("/api/workplace/templates/upload-url", {
      name: name || file.name.replace(/\.pdf$/i, ""),
      description,
      contentType: "application/pdf",
      sizeBytes: file.size,
    });
    if (!issued.ok) {
      setProgress(null);
      return setError(issued.error);
    }
    const putError = await put(issued.data.uploadUrl, file, setProgress);
    if (putError) {
      setProgress(null);
      return setError(putError);
    }
    const confirmed = await postJson<{ templateId: string; fields: number }>(`/api/workplace/templates/${issued.data.templateId}/confirm`, password ? { password } : {});
    setProgress(null);
    if (!confirmed.ok) return setError(confirmed.error);
    router.push(`/admin/workplace/templates/${confirmed.data.templateId}?new=1`);
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
      <p className="text-sm text-ink-muted sm:col-span-2">
        Upload a fillable PDF (one with form fields, like most IRS, USCIS and state forms). Locked forms are unlocked automatically, and the fields are found for
        you; then you check the labels and what fills in ahead of time.
      </p>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <input ref={fileInput} type="file" accept="application/pdf" className="sr-only" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        <Button type="button" variant="secondary" onClick={() => fileInput.current?.click()} disabled={progress !== null}>
          {file ? "Choose another PDF" : "Choose PDF"}
        </Button>
        <span className="text-sm text-ink-muted">{file ? file.name : "No file chosen"}</span>
      </div>
      <Field id="tpl-name" label="Form name (optional)" hint="Leave empty to use the file name. For example: IRS Form W-7">
        <Input id="tpl-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} placeholder={file ? file.name.replace(/\.pdf$/i, "") : undefined} />
      </Field>
      <Field id="tpl-desc" label="Short description (optional)" hint="Shown to staff when they choose a form.">
        <Input id="tpl-desc" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={500} />
      </Field>
      <Field id="tpl-password" label="PDF password (optional)" hint="Only if the PDF asks for a password to open. It is used once and never saved.">
        <Input id="tpl-password" type="password" autoComplete="off" value={password} onChange={(e) => setPassword(e.target.value)} maxLength={200} />
      </Field>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <Button type="submit" disabled={progress !== null || !file}>
          {progress !== null ? (progress < 100 ? `Uploading ${progress}%` : "Reading the fields…") : "Add template"}
        </Button>
      </div>
      {error && (
        <div className="sm:col-span-2">
          <Notice tone="danger">{error}</Notice>
        </div>
      )}
    </form>
  );
}
