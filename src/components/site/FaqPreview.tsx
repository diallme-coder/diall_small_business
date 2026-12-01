import { ButtonLink } from "@/components/ui";
import { FaqHashOpener } from "./FaqHashOpener";
import { FaqList } from "./FaqList";
import { faqItems } from "./faq-data";
import { getBusiness } from "@/lib/business-settings";
import { Section } from "./Section";

export async function FaqPreview() {
  const items = faqItems(await getBusiness());
  return (
    <Section id="faq" eyebrow="FAQ" title="Questions we hear every day">
      <div className="max-w-3xl">
        <FaqHashOpener />
        <FaqList items={items.filter((item) => item.preview)} />
        <ButtonLink href="/faq" variant="secondary" className="mt-6">
          See all questions
        </ButtonLink>
      </div>
    </Section>
  );
}
