import { ButtonLink } from "@/components/ui";
import { FaqHashOpener } from "./FaqHashOpener";
import { FaqList } from "./FaqList";
import { FAQ_ITEMS } from "./faq-data";
import { Section } from "./Section";

export function FaqPreview() {
  return (
    <Section id="faq" eyebrow="FAQ" title="Questions we hear every day">
      <div className="max-w-3xl">
        <FaqHashOpener />
        <FaqList items={FAQ_ITEMS.filter((item) => item.preview)} />
        <ButtonLink href="/faq" variant="secondary" className="mt-6">
          See all questions
        </ButtonLink>
      </div>
    </Section>
  );
}
