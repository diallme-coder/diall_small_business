import Link from "next/link";
import { BreadcrumbStructuredData } from "./StructuredData";
import { Container } from "./Container";

type Crumb = { name: string; path: string };

const linkClass =
  "inline-flex min-h-11 items-center text-on-navy underline-offset-4 hover:text-white hover:underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-signal-light";

/** Header band for inner pages; it holds the page's single h1 and, when given a trail, the breadcrumbs. */
export function PageBanner({ eyebrow, title, description, trail }: { eyebrow: string; title: string; description?: string; trail?: ReadonlyArray<Crumb> }) {
  return (
    <div className="bg-navy-dark text-white">
      <Container className="py-12 sm:py-16">
        {trail && trail.length > 1 ? (
          <>
            <BreadcrumbStructuredData trail={trail} />
            <nav aria-label="Breadcrumb" className="mb-4">
              <ol className="flex flex-wrap items-center gap-x-2 text-sm">
                {trail.map((crumb, index) => {
                  const last = index === trail.length - 1;
                  return (
                    <li key={crumb.path} className="flex items-center gap-2">
                      {last ? (
                        <span aria-current="page" className="font-semibold text-white">
                          {crumb.name}
                        </span>
                      ) : (
                        <Link href={crumb.path} className={linkClass}>
                          {crumb.name}
                        </Link>
                      )}
                      {!last && (
                        <span aria-hidden="true" className="text-on-navy">
                          /
                        </span>
                      )}
                    </li>
                  );
                })}
              </ol>
            </nav>
          </>
        ) : null}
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
