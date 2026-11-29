"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Card, Field, Notice, Select } from "@/components/ui";
import { postJson } from "@/lib/fetch-json";
import { ACCEPTED_IMAGES_TEXT, isImageType, MAX_IMAGE_BYTES } from "@/lib/image-rules";

type Item = { key: string; name: string; state: "waiting" | "uploading" | "checking" | "done" | "error"; progress: number; error?: string };

function put(url: string, file: File, onProgress: (p: number) => void): Promise<string | null> {
  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("Content-Type", file.type);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => resolve(xhr.status >= 200 && xhr.status < 300 ? null : "The upload was rejected. Please try again.");
    xhr.onerror = () => resolve("Network problem during upload. Please try again.");
    xhr.send(file);
  });
}

/** Admins pick one or more images; each is uploaded straight to private storage, checked, and put in the review queue. */
export function ImageUploader({ categories }: { categories: ReadonlyArray<{ id: string; name: string }> }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [categoryId, setCategoryId] = useState("");
  const [items, setItems] = useState<Item[]>([]);
  const [busy, setBusy] = useState(false);
  const patch = (key: string, change: Partial<Item>) => setItems((list) => list.map((i) => (i.key === key ? { ...i, ...change } : i)));

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    const queue = Array.from(files).map((file) => ({ file, item: { key: crypto.randomUUID(), name: file.name, state: "waiting" as const, progress: 0 } }));
    setItems(queue.map((q) => q.item));
    setBusy(true);
    for (const { file, item } of queue) {
      if (!isImageType(file.type)) {
        patch(item.key, { state: "error", error: `Not accepted. Use ${ACCEPTED_IMAGES_TEXT}.` });
        continue;
      }
      if (file.size > MAX_IMAGE_BYTES) {
        patch(item.key, { state: "error", error: "Larger than 10 MB." });
        continue;
      }
      patch(item.key, { state: "uploading" });
      const issued = await postJson<{ imageId: string; uploadUrl: string }>("/api/images/upload-url", {
        fileName: file.name,
        contentType: file.type,
        sizeBytes: file.size,
        ...(categoryId ? { categoryId } : {}),
      });
      if (!issued.ok) {
        patch(item.key, { state: "error", error: issued.error });
        continue;
      }
      const putError = await put(issued.data.uploadUrl, file, (progress) => patch(item.key, { progress }));
      if (putError) {
        patch(item.key, { state: "error", error: putError });
        continue;
      }
      patch(item.key, { state: "checking", progress: 100 });
      const confirmed = await postJson(`/api/images/${issued.data.imageId}/confirm`, {});
      patch(item.key, confirmed.ok ? { state: "done" } : { state: "error", error: confirmed.error });
    }
    setBusy(false);
    if (input.current) input.current.value = "";
    router.refresh();
  }

  const done = items.filter((i) => i.state === "done").length;
  return (
    <Card className="space-y-4">
      <div>
        <h2 className="text-lg font-bold text-ink">Upload images</h2>
        <p className="text-sm text-ink-muted">{ACCEPTED_IMAGES_TEXT}. New images wait in “Waiting for review” until an admin approves them; users only see approved images.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
        <Field id="upload-category" label="Put them in category">
          <Select id="upload-category" value={categoryId} onChange={(e) => setCategoryId(e.target.value)} disabled={busy}>
            <option value="">No category</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </Field>
        <div>
          <input ref={input} id="upload-files" type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" onChange={(e) => upload(e.target.files)} disabled={busy} />
          <Button type="button" onClick={() => input.current?.click()} disabled={busy}>
            {busy ? "Uploading…" : "Choose images"}
          </Button>
        </div>
      </div>
      {items.length > 0 && (
        <ul className="space-y-1 text-sm" aria-live="polite">
          {items.map((i) => (
            <li key={i.key} className="flex flex-wrap justify-between gap-2">
              <span className="truncate font-medium text-ink">{i.name}</span>
              <span className={i.state === "error" ? "text-red-700" : "text-ink-muted"}>
                {i.state === "waiting" && "Waiting"}
                {i.state === "uploading" && `Uploading ${i.progress}%`}
                {i.state === "checking" && "Checking the file…"}
                {i.state === "done" && "Uploaded, waiting for review"}
                {i.state === "error" && i.error}
              </span>
            </li>
          ))}
        </ul>
      )}
      {!busy && done > 0 && <Notice tone="success">{done} image{done === 1 ? "" : "s"} uploaded. Review them below to make them visible to users.</Notice>}
    </Card>
  );
}
