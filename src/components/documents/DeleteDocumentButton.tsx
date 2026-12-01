"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui";
import { requestJson } from "@/lib/fetch-json";

export function DeleteDocumentButton({ documentId, fileName }: { documentId: string; fileName: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function remove() {
    if (!window.confirm(`Delete "${fileName}"? This cannot be undone.`)) return;
    setBusy(true);
    setError(null);
    const result = await requestJson(`/api/documents/${documentId}`, { method: "DELETE" });
    if (result.ok) {
      router.refresh();
      return;
    }
    setError(result.error);
    setBusy(false);
  }

  return (
    <span className="inline-flex flex-col items-start">
      <Button size="sm" variant="ghost" className="text-red-700" disabled={busy} onClick={() => void remove()} aria-label={`Delete ${fileName}`}>
        Delete
      </Button>
      {error && <span role="alert" className="text-xs font-medium text-red-700">{error}</span>}
    </span>
  );
}
