import { Container } from "./Container";

/** Header band for inner pages; it holds the page's single h1. */
export function PageBanner({ eyebrow, title, description }: { eyebrow: string; title: string; description?: string }) {
  return (
    <div className="bg-navy-dark text-white">
      <Container className="py-12 sm:py-16">
        <p className="flex items-center gap-2 text-sm font-bold uppercase tracking-[0.16em] text-signal-light">
          <span aria-hidden="true" className="size-2 bg-signal-light" />
          {eyebrow}
        </p>
        <h1 className="mt-3 max-w-3xl font-display text-4xl font-extrabold leading-[1.05] tracking-tight text-balance sm:text-5xl">{title}</h1>
        {description && <p className="mt-4 max-w-2xl text-lg text-on-navy">{description}</p>}
      </Container>
      <div className="airmail-edge" aria-hidden="true" />
    </div>
  );
}
