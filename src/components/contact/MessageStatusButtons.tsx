"use client";

import type { MessageStatus } from "@prisma/client";
import { setMessageStatus } from "@/app/actions/contact";
import { Button } from "@/components/ui";
import { ActionNotice, useActionRunner } from "@/components/forms/action-runner";

const ACTIONS: ReadonlyArray<{ from: MessageStatus; to: MessageStatus; label: string }> = [
  { from: "NEW", to: "READ", label: "Mark read" },
  { from: "READ", to: "NEW", label: "Mark unread" },
  { from: "NEW", to: "ARCHIVED", label: "Archive" },
  { from: "READ", to: "ARCHIVED", label: "Archive" },
  { from: "ARCHIVED", to: "NEW", label: "Restore" },
];

export function MessageStatusButtons({ id, status }: { id: string; status: MessageStatus }) {
  const { pending, result, run } = useActionRunner(setMessageStatus);
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {ACTIONS.filter((a) => a.from === status).map((a) => (
          <Button key={a.to} size="sm" variant="secondary" disabled={pending} onClick={() => run({ id, status: a.to })}>
            {a.label}
          </Button>
        ))}
      </div>
      {result && !result.ok && <ActionNotice result={result} />}
    </div>
  );
}
