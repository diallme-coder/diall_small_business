"use client";

import { useState } from "react";
import type { Role } from "@prisma/client";
import { setUserRole } from "@/app/actions/users";
import { Button, Select } from "@/components/ui";
import { ActionNotice, useActionRunner } from "@/components/forms/action-runner";
import { ROLE_LABEL, ROLES } from "@/lib/permissions";

export function RoleSelect({ userId, email, role, locked }: { userId: string; email: string; role: Role; locked?: string }) {
  const [next, setNext] = useState<Role>(role);
  const { pending, result, run } = useActionRunner(setUserRole);

  if (locked) return <p className="text-sm text-ink-muted">{locked}</p>;
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <Select aria-label={`Role for ${email}`} value={next} onChange={(e) => setNext(e.target.value as Role)} className="w-32!">
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {ROLE_LABEL[r]}
            </option>
          ))}
        </Select>
        <Button type="button" size="sm" variant="secondary" disabled={pending || next === role} onClick={() => run({ userId, role: next })}>
          {pending ? "Saving…" : "Change"}
        </Button>
      </div>
      <ActionNotice result={result} />
    </div>
  );
}
