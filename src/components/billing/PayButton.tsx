"use client";

import { useState } from "react";
import { Button } from "@/components/ui";
import { postJson } from "@/lib/fetch-json";

export function PayButton({ invoiceId, label = "Pay now" }: { invoiceId: string; label?: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function pay() {
    setBusy(true);
    setError(null);
    const result = await postJson<{ url?: string }>("/api/checkout", { invoiceId });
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
        {busy ? "Opening secure checkout…" : label}
      </Button>
      {error && <p role="alert" className="mt-2 text-sm font-medium text-red-700">{error}</p>}
    </div>
  );
}
