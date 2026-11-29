"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { deleteFilledForm } from "@/app/actions/workplace";
import { Button, Card } from "@/components/ui";
import { ActionNotice, useActionRunner } from "@/components/forms/action-runner";

/** Admins only; two clicks, so a stray tap never deletes a form. */
export function DeleteFormButton({ id, versions }: { id: string; versions: number }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const { pending, result, run } = useActionRunner(deleteFilledForm);
  return (
    <Card className="space-y-3">
      <h2 className="text-lg font-bold text-ink">Delete</h2>
      <p className="text-sm text-ink-muted">Removes this form and all {versions} saved versions for good.</p>
      {confirming ? (
        <div className="flex flex-wrap gap-2">
          <Button type="button" className="bg-red-700! hover:bg-red-800!" disabled={pending} onClick={() => run({ id }, () => router.push("/admin/workplace"))}>
            Yes, delete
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
    </Card>
  );
}
