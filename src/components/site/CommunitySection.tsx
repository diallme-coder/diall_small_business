import { BUSINESS, TESTIMONIALS } from "@/lib/business";
import { ReviewsCta } from "./ReviewsCta";
import { Section } from "./Section";
import { Testimonials } from "./Testimonials";

/** Hidden entirely until there is a reviews link or at least one real testimonial. */
export function CommunitySection() {
  if (!BUSINESS.googleReviewsUrl && TESTIMONIALS.length === 0) return null;
  return (
    <Section id="reviews" eyebrow="Client reviews" title="What clients say" tone="mist">
      <div className="space-y-6">
        <Testimonials />
        <ReviewsCta />
      </div>
    </Section>
  );
}
