"use client";

import Link from "next/link";
import { useState } from "react";
import type { ImageStatus } from "@prisma/client";
import { moveImages, reviewImages } from "@/app/actions/images";
import { Badge, Button, Input, Select } from "@/components/ui";
import { ActionNotice, useActionRunner } from "@/components/forms/action-runner";
import { IMAGE_STATUS } from "@/lib/status-display";

export type AdminImageCard = { id: string; title: string; altText: string; status: ImageStatus; categoryName: string | null; uploadedBy: string };

/** The admin grid: tick images, then approve, reject or move them together. */
export function AdminImageGrid({ images, categories }: { images: ReadonlyArray<AdminImageCard>; categories: ReadonlyArray<{ id: string; name: string }> }) {
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [note, setNote] = useState("");
  const [target, setTarget] = useState("");
  const review = useActionRunner(reviewImages);
  const move = useActionRunner(moveImages);
  const ids = [...picked].filter((id) => images.some((i) => i.id === id));
  const toggle = (id: string) =>
    setPicked((set) => {
      const next = new Set(set);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const clear = () => {
    setPicked(new Set());
    setNote("");
  };
  const allPicked = ids.length === images.length && images.length > 0;
  const busy = review.pending || move.pending;

  return (
    <div className="space-y-4">
      <div className="sticky top-0 z-10 space-y-3 rounded-xl border border-line bg-white/95 p-3 backdrop-blur">
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-sm font-semibold text-ink">
            <input type="checkbox" className="size-5" checked={allPicked} onChange={() => setPicked(allPicked ? new Set() : new Set(images.map((i) => i.id)))} />
            {ids.length ? `${ids.length} selected` : "Select all"}
          </label>
          <Button type="button" size="sm" disabled={!ids.length || busy} onClick={() => review.run({ ids, decision: "APPROVED", note: "" }, clear)}>
            Approve
          </Button>
          <Input aria-label="Reason for rejecting" placeholder="Reason, to reject" value={note} onChange={(e) => setNote(e.target.value)} className="w-56!" maxLength={500} />
          <Button type="button" size="sm" variant="secondary" disabled={!ids.length || busy} onClick={() => review.run({ ids, decision: "REJECTED", note }, clear)}>
            Reject
          </Button>
          <span className="mx-1 hidden h-6 w-px bg-line sm:block" aria-hidden />
          <Select aria-label="Move to category" value={target} onChange={(e) => setTarget(e.target.value)} className="w-44!">
            <option value="">No category</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
          <Button type="button" size="sm" variant="secondary" disabled={!ids.length || busy} onClick={() => move.run({ ids, categoryId: target }, clear)}>
            Move
          </Button>
        </div>
        <ActionNotice result={review.result} />
        <ActionNotice result={move.result} />
      </div>

      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {images.map((image) => {
          const status = IMAGE_STATUS[image.status];
          const isPicked = picked.has(image.id);
          return (
            <li key={image.id} className={`overflow-hidden rounded-xl border-2 bg-white ${isPicked ? "border-navy" : "border-line"}`}>
              <div className="relative aspect-[4/3] bg-slate-100">
                {/* A plain img: private images are streamed by our own access-checked route, not the image optimizer. */}
                <img src={`/api/images/${image.id}`} alt={image.altText} loading="lazy" className="h-full w-full object-cover" />
                <label className="absolute left-2 top-2 grid size-9 cursor-pointer place-items-center rounded-lg bg-white/90 shadow">
                  <input type="checkbox" className="size-5" checked={isPicked} onChange={() => toggle(image.id)} aria-label={`Select ${image.title}`} />
                </label>
              </div>
              <div className="space-y-1.5 p-3">
                <div className="flex items-start justify-between gap-2">
                  <Link href={`/admin/images/${image.id}`} className="font-semibold text-navy underline underline-offset-2">
                    {image.title}
                  </Link>
                  <Badge tone={status.tone}>{status.label}</Badge>
                </div>
                <p className="text-sm text-ink-muted">
                  {image.categoryName ?? "No category"} · by {image.uploadedBy}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
