import type { ReactNode } from "react";
import { Notice } from "@/components/ui";
import { getBusiness } from "@/lib/business-settings";
import { Container } from "./Container";
import { PageBanner } from "./PageBanner";

const UPDATED = "November 27, 2026";

export function LegalSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="font-display text-2xl font-extrabold text-navy">{title}</h2>
      {children}
    </section>
  );
}

/** Shared shell for privacy and terms: banner, review notice while the site is a sample, readable column. */
export async function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  const business = await getBusiness();
  return (
    <>
      <PageBanner eyebrow="Legal" title={title} description={`Last updated ${UPDATED}.`} />
      <Container className="max-w-3xl space-y-10 py-14 text-lg text-ink-muted sm:py-20 [&_a]:font-semibold [&_a]:text-navy [&_a]:underline [&_a]:underline-offset-4 [&_li]:ml-5 [&_li]:list-disc [&_li]:pl-1 [&_ul]:space-y-2">
        {business.isSample && <Notice tone="warning">Draft text. Have a lawyer review before launch.</Notice>}
        {children}
      </Container>
    </>
  );
}
