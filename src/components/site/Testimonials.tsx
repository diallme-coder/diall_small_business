import { TESTIMONIALS } from "@/lib/business";

/** Renders only real, permissioned testimonials; nothing at all while the list is empty. */
export function Testimonials() {
  if (TESTIMONIALS.length === 0) return null;
  return (
    <ul className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
      {TESTIMONIALS.map((item) => (
        <li key={`${item.name}-${item.quote}`}>
          <figure className="h-full rounded-2xl border border-line bg-white p-6">
            <blockquote className="text-lg text-ink">&ldquo;{item.quote}&rdquo;</blockquote>
            <figcaption className="mt-4 text-sm text-ink-muted">
              <span className="font-bold text-ink">{item.name}</span>, {item.service}
            </figcaption>
          </figure>
        </li>
      ))}
    </ul>
  );
}
