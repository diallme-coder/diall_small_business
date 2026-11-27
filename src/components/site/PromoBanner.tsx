import { PROMOTIONS } from "@/lib/business";
import { Container } from "./Container";
import { Icon } from "./Icon";

/** Slim site-wide strip. Phones show the first offer only; the homepage lists every offer in full. */
export function PromoBanner() {
  return (
    <div className="bg-navy-dark text-on-navy">
      <Container>
        <ul aria-label="Current promotions" className="flex flex-wrap items-center justify-center gap-x-8 gap-y-1 py-2 text-sm">
          {PROMOTIONS.map((promo) => (
            <li key={promo.id} className="hidden items-center gap-2 first:flex sm:flex">
              <Icon name="tag" className="size-4 text-signal-light" />
              <span className="font-semibold text-white">{promo.title}</span>
            </li>
          ))}
        </ul>
      </Container>
    </div>
  );
}
