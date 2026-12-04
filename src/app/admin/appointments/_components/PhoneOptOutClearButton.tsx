"use client";

import { useRouter } from "next/navigation";
import { clearPhoneOptOut } from "@/app/actions/appointments";
import { useActionRunner } from "@/components/forms/action-runner";
import { Button } from "@/components/ui";

/** Shown only for a number on the STOP list; clearing is an explicit staff decision, not automatic. */
export function PhoneOptOutClearButton({ phone }: { phone: string }) {
  const router = useRouter();
  const { pending, result, run } = useActionRunner(clearPhoneOptOut);

  return (
    <div className="mt-2">
      <Button
        type="button"
        variant="secondary"
        size="sm"
        disabled={pending}
        onClick={() => {
          if (!window.confirm(`Allow appointment texts to ${phone} again? Only do this after the customer agrees.`)) return;
          run(phone, () => router.refresh());
        }}
      >
        {pending ? "Clearing…" : "Allow texts again"}
      </Button>
      {result && !result.ok && <p role="alert" className="mt-1 text-sm font-medium text-red-700">{result.error}</p>}
      {result?.ok && <p role="status" className="mt-1 text-sm font-medium text-green-800">Texts allowed again.</p>}
    </div>
  );
}
