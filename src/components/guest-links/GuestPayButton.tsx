"use client";

import { useState } from "react";
import { Button } from "@/components/ui";
import { postJson } from "@/lib/fetch-json";

export function GuestPayButton({ token, invoiceId, amountLabel }: { token: string; invoiceId: string; amountLabel: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function pay() {
    setBusy(true);
    setError(null);
    const result = await postJson<{ url?: string }>("/api/guest/checkout", { token, invoiceId });
    if (result.ok && result.data.url) {
      window.location.assign(result.data.url);
      return;
    }
    setError(result.ok ? "Could not start payment. Please try again." : result.error);
    setBusy(false);
  }

  return (
    <div>
      <Button type="button" onClick={pay} disabled={busy}>
        {busy ? "Opening secure checkout…" : `Pay ${amountLabel} now`}
      </Button>
      {error && <p role="alert" className="mt-2 text-sm font-medium text-red-700">{error}</p>}
    </div>
  );
}
