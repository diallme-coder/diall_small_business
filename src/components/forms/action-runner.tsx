"use client";

import { useState, useTransition } from "react";
import type { ActionResult } from "@/lib/action-result";
import { Notice } from "@/components/ui";

/** Runs a server action inside a transition and keeps its latest result for display. */
export function useActionRunner<Input>(action: (input: Input) => Promise<ActionResult<unknown>>) {
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<ActionResult<unknown> | null>(null);

  function run(input: Input, onSuccess?: () => void) {
    startTransition(async () => {
      const outcome = await action(input);
      setResult(outcome);
      if (outcome.ok) onSuccess?.();
    });
  }

  return { pending, result, run };
}

export function fieldError(result: ActionResult<unknown> | null, name: string): string | undefined {
  return result && !result.ok ? result.fieldErrors?.[name] : undefined;
}

/** Success or error banner for the latest action result. */
export function ActionNotice({ result }: { result: ActionResult<unknown> | null }) {
  if (!result) return null;
  if (result.ok) return <Notice tone="success">{result.message ?? "Saved."}</Notice>;
  return <Notice tone="danger">{result.error}</Notice>;
}

/** Reads every named control of a form into a plain object (the honeypot included). */
export function objectFromForm(form: HTMLFormElement): Record<string, string> {
  const values: Record<string, string> = {};
  for (const [key, value] of new FormData(form)) if (typeof value === "string") values[key] = value;
  return values;
}
