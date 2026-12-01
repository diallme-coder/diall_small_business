"use client";

import { useEffect, useState, useTransition } from "react";
import { scheduleLogout, setUserStatus, signOutNow } from "@/app/actions/user-sessions";
import { ActionNotice } from "@/components/forms/action-runner";
import { Button, Field, Input } from "@/components/ui";
import type { ActionResult } from "@/lib/action-result";

/** Local date-time text for the input, e.g. 2026-12-01T09:30, from a stored instant. */
function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function UserControls({ userId, status, logoutAt, isSelf }: { userId: string; status: "ACTIVE" | "INACTIVE"; logoutAt: string | null; isSelf: boolean }) {
  const [result, setResult] = useState<ActionResult<unknown> | null>(null);
  // Local times are filled in after the page loads, so the server and browser never disagree about the time zone.
  const [when, setWhen] = useState("");
  const [scheduledText, setScheduledText] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const inactive = status === "INACTIVE";

  useEffect(() => {
    setWhen(toLocalInput(logoutAt));
    setScheduledText(logoutAt ? new Date(logoutAt).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" }) : null);
  }, [logoutAt]);

  function run(action: () => Promise<ActionResult>, confirmText?: string) {
    if (confirmText && !window.confirm(confirmText)) return;
    startTransition(async () => setResult(await action()));
  }

  function schedule() {
    // The browser turns the local time into a UTC instant, so the time means the same place for the admin.
    const at = when ? new Date(when).toISOString() : null;
    run(() => scheduleLogout({ userId, at }));
  }

  return (
    <div className="space-y-6">
      <ActionNotice result={result} />

      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold text-navy">Sign-in access</h2>
        <p className="text-sm text-ink-muted">
          {inactive ? "This user is inactive: they cannot sign in until you activate them." : "This user is active and can sign in."}
        </p>
        <Button
          type="button"
          variant={inactive ? "primary" : "secondary"}
          disabled={pending || isSelf}
          onClick={() =>
            run(
              () => setUserStatus({ userId, status: inactive ? "ACTIVE" : "INACTIVE" }),
              inactive ? undefined : "Deactivate this user? They will be signed out everywhere and cannot sign in until you activate them again.",
            )
          }
        >
          {inactive ? "Activate user" : "Deactivate user"}
        </Button>
        {isSelf && <p className="text-sm text-ink-muted">You cannot change your own access.</p>}
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold text-navy">Sign out</h2>
        <p className="text-sm text-ink-muted">End every active session now. The user can sign in again afterwards.</p>
        <Button type="button" variant="secondary" disabled={pending || isSelf} onClick={() => run(() => signOutNow({ userId }), "Sign this user out of every device now?")}>
          Sign out now
        </Button>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold text-navy">Scheduled sign-out</h2>
        <p className="text-sm text-ink-muted">
          At this time the user is signed out everywhere and deactivated, so they cannot sign in until you activate them. Times use your local clock.
        </p>
        <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto] sm:items-end">
          <Field id="logout-at" label="Sign out at">
            <Input id="logout-at" type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} disabled={pending || isSelf} />
          </Field>
          <Button type="button" disabled={pending || isSelf || !when} onClick={schedule}>
            Schedule sign-out
          </Button>
          <Button type="button" variant="secondary" disabled={pending || isSelf || !logoutAt} onClick={() => { setWhen(""); run(() => scheduleLogout({ userId, at: null })); }}>
            Cancel scheduled sign-out
          </Button>
        </div>
        {scheduledText && <p className="text-sm text-ink-muted">Scheduled for {scheduledText} (your local time).</p>}
      </section>
    </div>
  );
}
