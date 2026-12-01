"use client";

import { useState, type FormEvent } from "react";
import { createCategory, deleteCategory, moveCategory, renameCategory } from "@/app/actions/images";
import { Button, Card, Field, Input } from "@/components/ui";
import { ActionNotice, fieldError, useActionRunner } from "@/components/forms/action-runner";

type Category = { id: string; name: string; imageCount: number };

function CategoryRow({ category, isFirst, isLast }: { category: Category; isFirst: boolean; isLast: boolean }) {
  const [name, setName] = useState(category.name);
  const [confirming, setConfirming] = useState(false);
  const rename = useActionRunner(renameCategory);
  const move = useActionRunner(moveCategory);
  const remove = useActionRunner(deleteCategory);
  const busy = rename.pending || move.pending || remove.pending;
  return (
    <li className="space-y-2 py-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex gap-1">
          <Button type="button" size="sm" variant="ghost" aria-label={`Move ${category.name} up`} disabled={isFirst || busy} onClick={() => move.run({ id: category.id, direction: "up" })}>
            ↑
          </Button>
          <Button type="button" size="sm" variant="ghost" aria-label={`Move ${category.name} down`} disabled={isLast || busy} onClick={() => move.run({ id: category.id, direction: "down" })}>
            ↓
          </Button>
        </div>
        <Input aria-label="Category name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} className="w-56!" />
        <Button type="button" size="sm" variant="secondary" disabled={busy || name.trim() === category.name} onClick={() => rename.run({ id: category.id, name })}>
          Rename
        </Button>
        <span className="text-sm text-ink-muted">
          {category.imageCount} image{category.imageCount === 1 ? "" : "s"}
        </span>
        {confirming ? (
          <>
            <Button type="button" size="sm" className="bg-red-700! hover:bg-red-800!" disabled={busy} onClick={() => remove.run({ id: category.id })}>
              Yes, delete
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setConfirming(false)}>
              Keep
            </Button>
          </>
        ) : (
          <Button type="button" size="sm" variant="ghost" onClick={() => setConfirming(true)}>
            Delete
          </Button>
        )}
      </div>
      {confirming && <p className="text-sm text-ink-muted">The images stay in the library without a category.</p>}
      <ActionNotice result={rename.result} />
      <ActionNotice result={remove.result} />
    </li>
  );
}

export function CategoryManager({ categories }: { categories: ReadonlyArray<Category> }) {
  const { pending, result, run } = useActionRunner(createCategory);
  const [name, setName] = useState("");
  function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    run({ name }, () => setName(""));
  }
  return (
    <div className="space-y-6">
      <Card>
        <form onSubmit={add} noValidate className="flex flex-wrap items-end gap-3">
          <div className="min-w-56 flex-1">
            <Field id="new-category" label="New category" error={fieldError(result, "name")}>
              <Input id="new-category" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="e.g. Office, Holidays, Shipping" />
            </Field>
          </div>
          <Button type="submit" disabled={pending}>
            {pending ? "Adding…" : "Add category"}
          </Button>
        </form>
        <div className="mt-3">
          <ActionNotice result={result?.ok ? result : null} />
        </div>
      </Card>
      <Card>
        <h2 className="text-lg font-bold text-ink">Categories</h2>
        <p className="text-sm text-ink-muted">Users see them in this order.</p>
        {categories.length === 0 ? (
          <p className="mt-4 text-ink-muted">No categories yet.</p>
        ) : (
          <ul className="mt-2 divide-y divide-line">
            {categories.map((c, i) => (
              <CategoryRow key={`${c.id}-${c.name}`} category={c} isFirst={i === 0} isLast={i === categories.length - 1} />
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
