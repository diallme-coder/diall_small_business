"use client";

import { cancelOwnAppointment } from "@/app/actions/appointments";
import { useActionRunner } from "@/components/forms/action-runner";
import { Button } from "@/components/ui";

export function CancelAppointmentButton({ appointmentId }: { appointmentId: string }) {
  const { pending, result, run } = useActionRunner(cancelOwnAppointment);

  function cancel() {
    if (window.confirm("Cancel this appointment?")) run(appointmentId);
  }

  return (
    <div>
      <Button variant="secondary" size="sm" onClick={cancel} disabled={pending}>
        {pending ? "Cancelling…" : "Cancel appointment"}
      </Button>
      {result && !result.ok && <p role="alert" className="mt-1 text-sm font-medium text-red-700">{result.error}</p>}
    </div>
  );
}
