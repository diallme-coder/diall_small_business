"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { deleteTemplate } from "@/app/actions/workplace";
import { Button } from "@/components/ui";
import { ActionNotice, useActionRunner } from "@/components/forms/action-runner";

/** Admins only. Two clicks; only offered for templates no saved form uses (the server refuses the rest). */
export function DeleteTemplateButton({ id, name }: { id: string; name: string }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const { pending, result, run } = useActionRunner(deleteTemplate);

  if (!confirming) {
    return (
      <Button type="button" variant="danger" size="sm" onClick={() => setConfirming(true)}>
        Delete
      </Button>
    );
  }
  return (
    <div className="flex w-full flex-wrap items-center gap-2" role="group" aria-label={`Confirm deleting ${name}`}>
      <span className="text-sm text-ink">Delete “{name}” for good?</span>
      <Button type="button" variant="danger" size="sm" disabled={pending} onClick={() => run({ id }, () => router.refresh())}>
        {pending ? "Deleting…" : "Yes, delete"}
      </Button>
      <Button type="button" variant="ghost" size="sm" onClick={() => setConfirming(false)}>
        Keep it
      </Button>
      <div className="w-full">
        <ActionNotice result={result} />
      </div>
    </div>
  );
}
