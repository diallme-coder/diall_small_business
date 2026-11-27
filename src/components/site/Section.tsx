import type { ReactNode } from "react";
import { Container } from "./Container";

type Tone = "paper" | "mist" | "kraft" | "navy";

const toneClass: Record<Tone, string> = {
  paper: "bg-white",
  mist: "bg-mist",
  kraft: "bg-kraft-light",
  navy: "bg-navy-dark text-white",
};

/** One homepage band: eyebrow, h2, intro and content, labelled for landmark navigation. */
export function Section({ id, eyebrow, title, intro, tone = "paper", children }: { id: string; eyebrow: string; title: string; intro?: string; tone?: Tone; children: ReactNode }) {
  const onNavy = tone === "navy";
  return (
    <section id={id} aria-labelledby={`${id}-heading`} className={`py-14 sm:py-20 ${toneClass[tone]}`}>
      <Container>
        <div className="mb-8 max-w-2xl sm:mb-10">
          <p className={`flex items-center gap-2 text-sm font-bold uppercase tracking-[0.14em] ${onNavy ? "text-signal-light" : "text-kraft-ink"}`}>
            <span aria-hidden="true" className={`size-2 ${onNavy ? "bg-signal-light" : "bg-signal"}`} />
            {eyebrow}
          </p>
          <h2 id={`${id}-heading`} className="mt-3 font-display text-3xl font-extrabold leading-[1.08] tracking-tight text-balance sm:text-4xl">
            {title}
          </h2>
          {intro && <p className={`mt-3 text-lg ${onNavy ? "text-on-navy" : "text-ink-muted"}`}>{intro}</p>}
        </div>
        {children}
      </Container>
    </section>
  );
}
