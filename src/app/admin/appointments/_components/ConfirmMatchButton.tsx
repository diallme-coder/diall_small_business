"use client";

import { confirmGuestMatch } from "@/app/actions/appointments";
import { useActionRunner } from "@/components/forms/action-runner";
import { Button } from "@/components/ui";

export function ConfirmMatchButton({ appointmentId }: { appointmentId: string }) {
  const { pending, result, run } = useActionRunner(confirmGuestMatch);

  return (
    <div className="mt-2">
      <Button variant="secondary" size="sm" onClick={() => run(appointmentId)} disabled={pending}>
        {pending ? "Confirming…" : "Confirm match"}
      </Button>
      {result && !result.ok && <p role="alert" className="mt-1 text-sm font-medium text-red-700">{result.error}</p>}
    </div>
  );
}
