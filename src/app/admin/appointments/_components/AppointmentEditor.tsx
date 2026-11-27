"use client";

import type { FormEvent } from "react";
import type { AppointmentStatus } from "@prisma/client";
import { updateAppointmentStatus } from "@/app/actions/appointments";
import { useActionRunner } from "@/components/forms/action-runner";
import { Button, Input, Select } from "@/components/ui";
import { APPOINTMENT_STATUS } from "@/lib/status-display";

type Props = { id: string; status: AppointmentStatus; staffNote: string | null };

export function AppointmentEditor({ id, status, staffNote }: Props) {
  const { pending, result, run } = useActionRunner(updateAppointmentStatus);

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    run({ id, status: String(form.get("status")), staffNote: String(form.get("staffNote") ?? "") });
  }

  return (
    <form onSubmit={save} className="flex min-w-64 flex-col gap-2">
      <label htmlFor={`status-${id}`} className="sr-only">Status</label>
      <Select id={`status-${id}`} name="status" defaultValue={status}>
        {Object.entries(APPOINTMENT_STATUS).map(([value, { label }]) => (
          <option key={value} value={value}>{label}</option>
        ))}
      </Select>
      <label htmlFor={`note-${id}`} className="sr-only">Staff note</label>
      <Input id={`note-${id}`} name="staffNote" defaultValue={staffNote ?? ""} placeholder="Staff note" maxLength={1000} />
      <div className="flex items-center gap-3">
        <Button type="submit" size="sm" disabled={pending}>{pending ? "Saving…" : "Save"}</Button>
        {result && (
          <span role={result.ok ? "status" : "alert"} className={`text-sm font-medium ${result.ok ? "text-green-800" : "text-red-700"}`}>
            {result.ok ? "Saved" : result.error}
          </span>
        )}
      </div>
    </form>
  );
}
