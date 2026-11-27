import type { FaqItem } from "./faq-data";

/** Native disclosure widgets: keyboard and screen-reader friendly, no JavaScript. */
export function FaqList({ items }: { items: ReadonlyArray<FaqItem> }) {
  return (
    <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
      {items.map((item) => (
        <details key={item.id} id={item.id} className="group">
          <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 px-5 py-3 text-left text-lg font-semibold text-ink marker:hidden hover:bg-mist focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-signal [&::-webkit-details-marker]:hidden">
            {item.question}
            <span aria-hidden="true" className="grid size-8 flex-none place-items-center rounded-full bg-navy-50 text-xl leading-none text-navy transition-transform group-open:rotate-45">+</span>
          </summary>
          <div className="space-y-3 px-5 pb-5 text-ink-muted">
            {item.answer.map((paragraph) => (
              <p key={paragraph.text} lang={paragraph.lang}>
                {paragraph.text}
              </p>
            ))}
          </div>
        </details>
      ))}
    </div>
  );
}
