"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import type { ImageStatus } from "@prisma/client";
import { deleteImage, reviewImages, updateImage } from "@/app/actions/images";
import { Button, Card, Field, Input, Select, Textarea } from "@/components/ui";
import { ActionNotice, fieldError, objectFromForm, useActionRunner } from "@/components/forms/action-runner";

type Props = {
  image: { id: string; title: string; altText: string; description: string; tags: string; categoryId: string; sortOrder: number; status: ImageStatus };
  categories: ReadonlyArray<{ id: string; name: string }>;
};

export function ImageDetailsForm({ image, categories }: Props) {
  const { pending, result, run } = useActionRunner(updateImage);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    run({ ...objectFromForm(event.currentTarget), id: image.id });
  }
  return (
    <Card>
      <h2 className="text-lg font-bold text-ink">Details</h2>
      <form onSubmit={submit} noValidate className="mt-4 space-y-4">
        <Field id="title" label="Title" required error={fieldError(result, "title")}>
          <Input id="title" name="title" defaultValue={image.title} maxLength={120} required />
        </Field>
        <Field id="altText" label="Description for screen readers (alt text)" required hint="What the image shows, in one sentence." error={fieldError(result, "altText")}>
          <Input id="altText" name="altText" defaultValue={image.altText} maxLength={200} required />
        </Field>
        <Field id="description" label="Notes for users (optional)" error={fieldError(result, "description")}>
          <Textarea id="description" name="description" defaultValue={image.description} rows={3} maxLength={500} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-[1fr_1fr_8rem]">
          <Field id="tags" label="Search tags" hint="Separate with commas: office, tax season" error={fieldError(result, "tags")}>
            <Input id="tags" name="tags" defaultValue={image.tags} maxLength={800} />
          </Field>
          <Field id="categoryId" label="Category" error={fieldError(result, "categoryId")}>
            <Select id="categoryId" name="categoryId" defaultValue={image.categoryId}>
              <option value="">No category</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field id="sortOrder" label="Order" hint="Lower shows first." error={fieldError(result, "sortOrder")}>
            <Input id="sortOrder" name="sortOrder" defaultValue={String(image.sortOrder)} inputMode="numeric" />
          </Field>
        </div>
        <ActionNotice result={result} />
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save details"}
        </Button>
      </form>
    </Card>
  );
}

export function ImageReviewPanel({ id, status, reviewNote }: { id: string; status: ImageStatus; reviewNote: string }) {
  const [note, setNote] = useState(reviewNote);
  const { pending, result, run } = useActionRunner(reviewImages);
  return (
    <Card className="space-y-3">
      <h2 className="text-lg font-bold text-ink">Review</h2>
      <p className="text-sm text-ink-muted">Only approved images are shown to users.</p>
      <Field id="review-note" label="Reason (needed to reject)" error={fieldError(result, "note")}>
        <Textarea id="review-note" value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={500} />
      </Field>
      <div className="flex flex-wrap gap-2">
        {status !== "APPROVED" && (
          <Button type="button" disabled={pending} onClick={() => run({ ids: [id], decision: "APPROVED", note: "" })}>
            Approve
          </Button>
        )}
        {status !== "REJECTED" && (
          <Button type="button" variant="secondary" disabled={pending} onClick={() => run({ ids: [id], decision: "REJECTED", note })}>
            Reject
          </Button>
        )}
        {status !== "PENDING" && (
          <Button type="button" variant="ghost" disabled={pending} onClick={() => run({ ids: [id], decision: "PENDING", note: "" })}>
            Send back to review
          </Button>
        )}
      </div>
      <ActionNotice result={result} />
    </Card>
  );
}

/** Two clicks, so a stray tap never deletes an image. */
export function DeleteImageButton({ id, selectedBy }: { id: string; selectedBy: number }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const { pending, result, run } = useActionRunner(deleteImage);
  return (
    <Card className="space-y-3 border-red-200">
      <h2 className="text-lg font-bold text-ink">Delete</h2>
      <p className="text-sm text-ink-muted">
        Removes the image and its file for good.{selectedBy > 0 ? ` ${selectedBy} user${selectedBy === 1 ? " has" : "s have"} it in their selection; it disappears for them too.` : ""}
      </p>
      {confirming ? (
        <div className="flex flex-wrap gap-2">
          <Button type="button" className="bg-red-700! hover:bg-red-800!" disabled={pending} onClick={() => run({ id }, () => router.push("/admin/images"))}>
            {pending ? "Deleting…" : "Yes, delete permanently"}
          </Button>
          <Button type="button" variant="ghost" onClick={() => setConfirming(false)}>
            Keep it
          </Button>
        </div>
      ) : (
        <Button type="button" variant="secondary" onClick={() => setConfirming(true)}>
          Delete image
        </Button>
      )}
      <ActionNotice result={result} />
    </Card>
  );
}
