import type { Metadata } from "next";
import { ButtonLink, Card } from "@/components/ui";

export const metadata: Metadata = {
  title: "Link expired",
  robots: { index: false, follow: false },
};

export default function GuestLinkNotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-16 sm:py-24">
      <Card className="space-y-4 p-8">
        <h1 className="text-3xl font-bold tracking-tight text-ink">This link is invalid or has expired</h1>
        <p className="text-ink-muted">
          Ask our office for a new secure link. For your safety, the old link cannot be used to pay an invoice or upload
          documents.
        </p>
        <div className="flex flex-wrap gap-3">
          <ButtonLink href="/contact">Contact the office</ButtonLink>
          <ButtonLink href="/" variant="secondary">Back to the website</ButtonLink>
        </div>
      </Card>
    </div>
  );
}
