import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui";
import { Container } from "@/components/site/Container";
import { FaqHashOpener } from "@/components/site/FaqHashOpener";
import { FaqList } from "@/components/site/FaqList";
import { FAQ_TOPICS, faqItems } from "@/components/site/faq-data";
import { FaqStructuredData } from "@/components/site/StructuredData";
import { getBusiness } from "@/lib/business-settings";
import { PageBanner } from "@/components/site/PageBanner";

export const metadata: Metadata = { title: "Frequently asked questions" };

export default async function FaqPage() {
  const items = faqItems(await getBusiness());
  return (
    <>
      <FaqStructuredData />
      <PageBanner
        eyebrow="FAQ"
        title="Frequently asked questions"
        description="Straight answers about taxes, shipping, payments and our office."
        trail={[
          { name: "Home", path: "/" },
          { name: "FAQ", path: "/faq" },
        ]}
      />
      <Container className="max-w-4xl space-y-12 py-14 sm:py-20">
        <FaqHashOpener />
        {FAQ_TOPICS.filter((topic) => items.some((item) => item.topic === topic.id)).map((topic) => (
          <section key={topic.id} aria-labelledby={`faq-${topic.id}`}>
            <h2 id={`faq-${topic.id}`} className="mb-4 font-display text-2xl font-extrabold text-navy">
              {topic.title}
            </h2>
            <FaqList items={items.filter((item) => item.topic === topic.id)} />
          </section>
        ))}
        <div className="rounded-2xl bg-kraft-light p-6">
          <h2 className="font-display text-xl font-extrabold text-navy">Still have a question?</h2>
          <p className="mt-1 text-ink-muted">Call, message us on WhatsApp or send a note. We are happy to help.</p>
          <ButtonLink href="/contact" className="mt-4">
            Contact us
          </ButtonLink>
        </div>
      </Container>
    </>
  );
}
