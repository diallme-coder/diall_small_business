import Link from "next/link";
import { BUSINESS } from "@/lib/business";
import { getBusiness } from "@/lib/business-settings";
import { anyTaxService, type ServiceSwitches } from "@/lib/business-profile";
import { DISCLAIMERS } from "@/lib/disclaimers";
import { BrandLogo } from "./BrandLogo";
import { BusinessHours } from "./BusinessHours";
import { Container } from "./Container";
import { contactLinks } from "./contact-links";
import { Icon } from "./Icon";
import { FOOTER_LINKS, visibleLinks } from "./nav-items";

const linkClass = "inline-flex min-h-11 items-center text-on-navy underline-offset-4 hover:text-white hover:underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-signal-light";

function LinkColumn({ title, links }: { title: string; links: ReadonlyArray<{ href: string; label: string }> }) {
  return (
    <nav aria-label={title}>
      <h2 className="text-sm font-bold uppercase tracking-[0.14em] text-signal-light">{title}</h2>
      <ul className="mt-3">
        {links.map((link) => (
          <li key={link.href + link.label}>
            <Link href={link.href} className={linkClass}>
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function Disclaimers({ isSample, services }: { isSample: boolean; services: ServiceSwitches }) {
  const tax = anyTaxService(services);
  const all: ReadonlyArray<{ id: string; text: string; lang?: "es"; show: boolean }> = [
    { id: "sample", text: DISCLAIMERS.sample, show: isSample },
    { id: "tax", text: DISCLAIMERS.tax, show: tax },
    { id: "itin", text: DISCLAIMERS.itin, show: services.itin },
    { id: "immigration", text: DISCLAIMERS.immigration, show: true },
    { id: "notaryEn", text: DISCLAIMERS.notaryEn, show: services.notary },
    { id: "notaryEs", text: DISCLAIMERS.notaryEs, lang: "es", show: services.notary },
    { id: "money", text: DISCLAIMERS.money, show: services.moneyTransfer },
    { id: "shipping", text: DISCLAIMERS.shipping, show: services.shipping },
    { id: "pricing", text: DISCLAIMERS.pricing, show: true },
  ];
  const notices = all.filter((n) => n.show);
  return (
    <div className="space-y-2 text-xs leading-relaxed text-on-navy">
      {notices.map((notice) => (
        <p key={notice.id} lang={notice.lang}>
          {notice.text}
        </p>
      ))}
    </div>
  );
}

export async function SiteFooter() {
  const business = await getBusiness();
  const { emailHref, phoneHref, whatsappHref } = contactLinks(business);
  return (
    <footer className="bg-navy-dark text-white">
      <div className="airmail-edge" aria-hidden="true" />
      <Container className="grid gap-10 py-14 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.2fr]">
        <div>
          <div className="flex items-center gap-3">
            <BrandLogo className="size-10 flex-none" />
            <p className="font-display text-xl font-extrabold leading-tight">{business.name}</p>
          </div>
          <address className="mt-5 space-y-1 not-italic text-on-navy">
            <p>{business.fullAddress}</p>
            <p>
              <a href={phoneHref} className={linkClass}>
                {business.phone}
              </a>
            </p>
            <p>
              <a href={whatsappHref} className={linkClass}>
                WhatsApp us
              </a>
            </p>
            <p>
              <a href={emailHref} className={linkClass}>
                {business.email}
              </a>
            </p>
          </address>
          <p className="mt-3 text-sm text-on-navy">Languages: {BUSINESS.languages.join(" · ")}</p>
          {/* A trust signal a tax client looks for, in the same words as the documents disclaimer. */}
          <p className="mt-4 flex items-start gap-2 text-sm text-on-navy">
            <Icon name="shield" className="mt-0.5 size-5 flex-none text-signal-light" />
            <span>
              Your documents and tax returns stay private: encrypted in transit and at rest, in a private store.{" "}
              <Link href="/privacy" className="underline underline-offset-4 hover:text-white">
                How we protect them
              </Link>
            </span>
          </p>
        </div>
        <LinkColumn title="Services" links={visibleLinks(FOOTER_LINKS.services, business.services)} />
        <LinkColumn title="Company" links={FOOTER_LINKS.company} />
        <section aria-labelledby="footer-hours">
          <h2 id="footer-hours" className="text-sm font-bold uppercase tracking-[0.14em] text-signal-light">
            Hours
          </h2>
          <div className="mt-3">
            <BusinessHours tone="dark" />
          </div>
        </section>
      </Container>
      <div className="border-t border-white/15">
        <Container className="space-y-5 py-8">
          <Disclaimers isSample={business.isSample} services={business.services} />
          <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-on-navy">
            <p>
              &copy; {new Date().getFullYear()} {business.legalName}. All rights reserved.
            </p>
            <a href="#main" className={linkClass}>
              Back to top
            </a>
          </div>
        </Container>
      </div>
    </footer>
  );
}
