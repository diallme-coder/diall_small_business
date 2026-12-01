"use client";

import { useState } from "react";
import { Button } from "@/components/ui";

/** Copies `email,consent_date` rows (with a header) to the clipboard. No download needed. */
export function CopyEmailsButton({ rows }: { rows: ReadonlyArray<{ email: string; consentDate: string }> }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");

  async function copy() {
    const csv = ["email,consent_date", ...rows.map((r) => `${r.email},${r.consentDate}`)].join("\n");
    try {
      await navigator.clipboard.writeText(csv);
      setState("copied");
    } catch {
      setState("failed");
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button variant="secondary" onClick={copy} disabled={rows.length === 0}>
        Copy as CSV
      </Button>
      <span role="status" className="text-sm text-ink-muted">
        {state === "copied" && `Copied ${rows.length} subscribers.`}
        {state === "failed" && "Could not copy. Select the list below and copy it by hand."}
      </span>
    </div>
  );
}
