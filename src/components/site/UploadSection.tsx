import { UploadPortalTeaser } from "@/components/documents/UploadPortalTeaser";
import { DISCLAIMERS } from "@/lib/disclaimers";
import { Section } from "./Section";

export function UploadSection() {
  return (
    <Section id="documents" eyebrow="Document upload" title="Send your tax documents securely" intro="Upload W-2s, 1099s, ID and business documents from your phone or computer." tone="mist">
      <UploadPortalTeaser />
      <p className="mt-6 max-w-3xl text-sm text-ink-muted">{DISCLAIMERS.documents}</p>
    </Section>
  );
}
