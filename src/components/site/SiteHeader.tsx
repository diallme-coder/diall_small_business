import Link from "next/link";
import { Show, UserButton } from "@clerk/nextjs";
import { ButtonLink } from "@/components/ui";
import { getBusiness } from "@/lib/business-settings";
import { AuthLinks } from "./AuthLinks";
import { BrandLogo } from "./BrandLogo";
import { Container } from "./Container";
import { Icon } from "./Icon";
import { MobileMenu } from "./MobileMenu";
import { NavLinks } from "./NavLinks";
import { NAV_ITEMS, visibleLinks } from "./nav-items";

const focusRing = "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-signal";

export async function SiteHeader() {
  const business = await getBusiness();
  const navItems = visibleLinks(NAV_ITEMS, business.services);
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-white/95 backdrop-blur">
      <Container className="flex h-16 items-center gap-2">
        <Link href="/" className={`-ml-1 flex min-h-11 min-w-0 items-center gap-2.5 rounded-lg px-1 ${focusRing}`}>
          <BrandLogo className="size-9 flex-none" />
          <span className="font-display text-[15px] font-extrabold leading-tight tracking-tight text-navy sm:text-lg">{business.name}</span>
        </Link>

        <nav aria-label="Primary" className="ml-4 hidden lg:block">
          <NavLinks orientation="row" items={navItems} />
        </nav>

        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          <a href={`tel:${business.phoneE164}`} className={`hidden min-h-11 items-center gap-2 rounded-lg px-2 font-semibold text-navy hover:bg-navy-50 xl:inline-flex ${focusRing}`}>
            <Icon name="phone" />
            {business.phone}
          </a>
          <a href={`tel:${business.phoneE164}`} className={`grid size-11 place-items-center rounded-lg text-navy hover:bg-navy-50 lg:hidden ${focusRing}`}>
            <Icon name="phone" className="size-6" />
            <span className="sr-only">Call {business.phone}</span>
          </a>
          <div className="hidden items-center gap-1 lg:flex">
            <AuthLinks />
          </div>
          <ButtonLink href="/book" size="md" className="hidden sm:inline-flex">
            Book now
          </ButtonLink>
          <MobileMenu>
            <nav aria-label="Mobile">
              <NavLinks orientation="column" items={navItems} />
            </nav>
            <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-line pt-4">
              <ButtonLink href="/book" size="lg" className="flex-1">
                Book now
              </ButtonLink>
              <Show when="signed-out">
                <ButtonLink href="/sign-in" variant="secondary" size="lg" className="flex-1">
                  Sign in
                </ButtonLink>
              </Show>
              <Show when="signed-in">
                <ButtonLink href="/dashboard" variant="secondary" size="lg" className="flex-1">
                  Dashboard
                </ButtonLink>
                <UserButton />
              </Show>
            </div>
          </MobileMenu>
        </div>
      </Container>
    </header>
  );
}
