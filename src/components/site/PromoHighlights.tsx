import { getBusiness } from "@/lib/business-settings";
import { activePromotions } from "@/lib/business-profile";
import { todayISO } from "@/lib/business-time";
import { Icon } from "./Icon";
import { Section } from "./Section";

/** The date-windowed offers, listed in full. Nothing renders once every promotion has ended. */
export async function PromoHighlights() {
  const { promotions } = await getBusiness();
  const current = activePromotions(promotions, todayISO());
  if (current.length === 0) return null;
  return (
    <Section id="promotions" eyebrow="Promotions" title="Offers this season" tone="kraft">
      <ul className="grid gap-4 md:grid-cols-3">
        {current.map((promo) => (
          <li key={promo.title} className="flex gap-4 rounded-2xl border-2 border-dashed border-kraft-ink/40 bg-white p-5">
            <span className="grid size-11 flex-none place-items-center rounded-xl bg-signal-dark text-white">
              <Icon name="tag" />
            </span>
            <div>
              <h3 className="font-display text-lg font-extrabold leading-tight text-navy">{promo.title}</h3>
              <p className="mt-1 text-ink-muted">{promo.text}</p>
            </div>
          </li>
        ))}
      </ul>
    </Section>
  );
}
