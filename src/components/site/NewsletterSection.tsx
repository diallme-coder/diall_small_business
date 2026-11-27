import { NewsletterForm } from "@/components/contact/NewsletterForm";
import { Section } from "./Section";

export function NewsletterSection() {
  return (
    <Section id="newsletter" eyebrow="Newsletter" title="Deadlines and offers, by email" intro="Tax deadlines, promotions and shipping reminders. Unsubscribe any time." tone="navy">
      <div className="max-w-xl rounded-2xl bg-white p-5 text-ink sm:p-6">
        <NewsletterForm />
      </div>
    </Section>
  );
}
