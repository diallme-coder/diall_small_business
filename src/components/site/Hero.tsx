import Image from "next/image";
import type { CSSProperties, ReactNode } from "react";
import { ButtonLink } from "@/components/ui";
import { BUSINESS } from "@/lib/business";
import { getAppearance } from "@/lib/appearance-store";
import { getBusiness } from "@/lib/business-settings";
import { anyTaxService } from "@/lib/business-profile";
import { Container } from "./Container";
import { CounterScene } from "./CounterScene";
import { hoursSummary } from "./hours";
import { Icon, type IconName } from "./Icon";

const riseDelay = (ms: number): CSSProperties => ({ "--rise-delay": `${ms}ms` }) as CSSProperties;
const onDark = "border-white! bg-transparent! text-white! hover:bg-white/10!";

function HeroFact({ icon, children }: { icon: IconName; children: ReactNode }) {
  return (
    <li className="flex items-start gap-3">
      <span className="mt-0.5 grid size-8 flex-none place-items-center rounded-full bg-white/10 text-signal-light">
        <Icon name={icon} className="size-4" />
      </span>
      <span>{children}</span>
    </li>
  );
}

export async function Hero() {
  const business = await getBusiness();
  const look = await getAppearance();
  const tax = anyTaxService(business.services);
  const shipping = business.services.shipping;
  return (
    <section aria-labelledby="hero-heading" className="bg-navy-dark text-white">
      <Container className="grid items-center gap-10 py-12 sm:py-16 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14 lg:py-20">
        <div>
          <p className="rise text-sm font-bold uppercase tracking-[0.16em] text-signal-light">{business.address.city}, {business.address.state}</p>
          <h1 id="hero-heading" style={riseDelay(80)} className="rise mt-3 font-display text-4xl font-extrabold leading-[1.04] tracking-tight text-balance sm:text-5xl lg:text-6xl">
            {look.heroHeadline || "Tax Preparation & Shipping Center"}
          </h1>
          <p style={riseDelay(160)} className="rise mt-5 max-w-xl text-lg text-on-navy sm:text-xl">
            {look.heroTagline || [tax && "Fast Tax Filing", shipping && "Shipping Between the U.S. and Niger", "Professional Business Services"].filter(Boolean).join(", ")}
          </p>
          <div style={riseDelay(240)} className="rise mt-8 grid grid-cols-2 gap-3 sm:flex sm:flex-wrap">
            {tax && <ButtonLink href="/book" size="lg" className="px-3! sm:px-6!">File Taxes</ButtonLink>}
            {shipping && <ButtonLink href="/quote" variant={tax ? "secondary" : "primary"} size="lg" className={`px-3! sm:px-6! ${tax ? onDark : ""}`}>Ship to Niger</ButtonLink>}
            {shipping && <ButtonLink href="/track" variant="secondary" size="lg" className={`px-3! sm:px-6! ${onDark}`}>Track a Package</ButtonLink>}
            <ButtonLink href="/contact" variant="secondary" size="lg" className={`px-3! sm:px-6! ${onDark}`}>Contact Us</ButtonLink>
          </div>
          <ul style={riseDelay(320)} className="rise mt-10 grid gap-4 text-sm text-on-navy sm:grid-cols-2">
            <HeroFact icon="clock">
              <span className="block font-semibold text-white">Hours</span>
              {hoursSummary(business.hours)}
            </HeroFact>
            <HeroFact icon="pin">
              <span className="block font-semibold text-white">Visit us</span>
              {business.fullAddress}
            </HeroFact>
            <HeroFact icon="globe">
              <span className="block font-semibold text-white">We speak</span>
              {BUSINESS.languages.join(", ")}
            </HeroFact>
          </ul>
        </div>

        <div style={riseDelay(200)} className="rise relative">
          <div aria-hidden="true" className="absolute -inset-3 rounded-[2rem] border-2 border-dashed border-kraft/60" />
          <div className="relative overflow-hidden rounded-3xl shadow-2xl ring-1 ring-white/15">
            {look.headerImageId ? (
              // The chosen header picture; the business name is the alt text, since the picture is a photo of the office or the team.
              // A fixed 4:3 frame keeps the page from jumping while the photo loads, and next/image serves it at the width it is drawn.
              <div className="relative aspect-[4/3]">
                <Image
                  src="/api/appearance/image/header"
                  alt={business.name}
                  fill
                  priority
                  sizes="(min-width: 1024px) 45vw, (min-width: 640px) 88vw, 92vw"
                  className="object-cover"
                />
              </div>
            ) : (
              <CounterScene className="block h-auto w-full" />
            )}
          </div>
        </div>
      </Container>
      <div className="airmail-edge" aria-hidden="true" />
    </section>
  );
}
