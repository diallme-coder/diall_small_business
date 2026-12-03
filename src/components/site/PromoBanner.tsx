import { getBusiness } from "@/lib/business-settings";
import { activePromotions } from "@/lib/business-profile";
import { todayISO } from "@/lib/business-time";
import { Container } from "./Container";
import { Icon } from "./Icon";

/**
 * Slim site-wide strip. Phones show the first offer only; the homepage lists every offer in full.
 * Only promotions whose start and end dates cover today appear, so a seasonal deadline retires itself.
 */
export async function PromoBanner() {
  const { promotions } = await getBusiness();
  const current = activePromotions(promotions, todayISO());
  if (current.length === 0) return null;
  return (
    <div className="bg-navy-dark text-on-navy">
      <Container>
        <ul aria-label="Current promotions" className="flex flex-wrap items-center justify-center gap-x-8 gap-y-1 py-2 text-sm">
          {current.map((promo) => (
            <li key={promo.title} className="hidden items-center gap-2 first:flex sm:flex">
              <Icon name="tag" className="size-4 text-signal-light" />
              <span className="font-semibold text-white">{promo.title}</span>
            </li>
          ))}
        </ul>
      </Container>
    </div>
  );
}
