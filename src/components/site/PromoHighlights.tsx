import { PROMOTIONS } from "@/lib/business";
import { Icon } from "./Icon";
import { Section } from "./Section";

export function PromoHighlights() {
  return (
    <Section id="promotions" eyebrow="Promotions" title="Offers this season" tone="kraft">
      <ul className="grid gap-4 md:grid-cols-3">
        {PROMOTIONS.map((promo) => (
          <li key={promo.id} className="flex gap-4 rounded-2xl border-2 border-dashed border-kraft-ink/40 bg-white p-5">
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
