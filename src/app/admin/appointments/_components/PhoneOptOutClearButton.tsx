"use client";

import { useRouter } from "next/navigation";
import { clearPhoneOptOut } from "@/app/actions/appointments";
import { useActionRunner } from "@/components/forms/action-runner";
import { Button } from "@/components/ui";

/**
 * Shown only for a number on the local STOP list. Removing the local row does not clear Twilio's
 * block; if Twilio still blocks the number, the customer must reply START or UNSTOP before the
 * provider will deliver again. An opt-in reply normally removes the row through the webhook.
 */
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
          if (!window.confirm(`Remove ${phone} from the local opt-out list? This only removes the local block; if Twilio still blocks the number, the customer must reply START or UNSTOP before texts will deliver. An opt-in reply normally removes this row automatically.`)) return;
          run(phone, () => router.refresh());
        }}
      >
        {pending ? "Removing…" : "Remove local block"}
      </Button>
      {result && !result.ok && <p role="alert" className="mt-1 text-sm font-medium text-red-700">{result.error}</p>}
      {result?.ok && <p role="status" className="mt-1 text-sm font-medium text-green-800">Removed from the local list. If Twilio still blocks the number, the customer must reply START or UNSTOP before texts will deliver; an opt-in reply normally clears this automatically.</p>}
    </div>
  );
}
