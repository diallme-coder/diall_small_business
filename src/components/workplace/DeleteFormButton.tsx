"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { deleteFilledForm } from "@/app/actions/workplace";
import { Button } from "@/components/ui";
import { ActionNotice, useActionRunner } from "@/components/forms/action-runner";

/** Admins only; two clicks, so a stray tap never deletes a form. */
export function DeleteFormButton({ id, versions }: { id: string; versions: number }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const { pending, result, run } = useActionRunner(deleteFilledForm);
  return (
    <details className="group rounded-xl border border-line bg-white">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between px-4 font-semibold text-ink hover:bg-mist">
        Delete this form
        <span aria-hidden className="transition-transform group-open:rotate-90">›</span>
      </summary>
      <div className="space-y-3 border-t border-line p-4">
        <p className="text-sm text-ink-muted">Removes this form and all {versions} saved version{versions === 1 ? "" : "s"} for good. This cannot be undone.</p>
        {confirming ? (
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="danger" disabled={pending} onClick={() => run({ id }, () => router.push("/admin/workplace"))}>
              {pending ? "Deleting…" : "Yes, delete for good"}
            </Button>
            <Button type="button" variant="ghost" onClick={() => setConfirming(false)}>
              Keep it
            </Button>
          </div>
        ) : (
          <Button type="button" variant="secondary" onClick={() => setConfirming(true)}>
            Delete form
          </Button>
        )}
        <ActionNotice result={result} />
      </div>
    </details>
  );
}
