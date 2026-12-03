import { anyTaxService, type ServiceKey, type ServiceSwitches } from "@/lib/business-profile";

/** A link that only shows while its service is switched on. */
export type SiteLink = { href: string; label: string; needs?: "tax" | Exclude<ServiceKey, "liveChat"> };

/** A top-level link, optionally with a short menu of pages under it. */
export type NavItem = SiteLink & { readonly children?: ReadonlyArray<SiteLink> };

/** What the header renders: the visible links, with any switched-off children already removed. */
export type NavLink = { href: string; label: string; children?: ReadonlyArray<{ href: string; label: string }> };

/**
 * Primary navigation. Services and Shipping are groups: the parent still opens its own page,
 * and the menu puts the individual services one click away instead of burying them in the page.
 */
export const NAV_ITEMS: ReadonlyArray<NavItem> = [
  {
    href: "/services",
    label: "Services",
    children: [
      { href: "/services#tax", label: "Tax preparation", needs: "tax" },
      { href: "/services#bookkeeping", label: "Bookkeeping", needs: "bookkeeping" },
      { href: "/services#itin", label: "ITIN help", needs: "itin" },
      { href: "/refund-estimator", label: "Refund estimator", needs: "individualTax" },
      { href: "/services#notary", label: "Notary public", needs: "notary" },
      { href: "/services#money-transfer", label: "Money transfer", needs: "moneyTransfer" },
      { href: "/services#print-copy-scan", label: "Print, copy and scan", needs: "printing" },
      { href: "/book", label: "Book an appointment", needs: "tax" },
    ],
  },
  {
    href: "/quote",
    label: "Shipping",
    needs: "shipping",
    children: [
      { href: "/quote", label: "Price a package", needs: "shipping" },
      { href: "/track", label: "Track a package", needs: "shipping" },
      { href: "/services#shipping", label: "How shipping works", needs: "shipping" },
    ],
  },
  { href: "/pricing", label: "Pricing" },
  { href: "/faq", label: "FAQ" },
  { href: "/contact", label: "Contact" },
];

export const FOOTER_LINKS: Record<"services" | "company", ReadonlyArray<SiteLink>> = {
  services: [
    { href: "/book", label: "Book a tax appointment", needs: "tax" },
    { href: "/refund-estimator", label: "Refund estimator", needs: "individualTax" },
    { href: "/quote", label: "Shipping to Niger", needs: "shipping" },
    { href: "/track", label: "Track a package", needs: "shipping" },
    { href: "/services", label: "All services" },
  ],
  company: [
    { href: "/pricing", label: "Pricing" },
    { href: "/faq", label: "FAQ" },
    { href: "/contact", label: "Contact us" },
    { href: "/privacy", label: "Privacy policy" },
    { href: "/terms", label: "Terms of service" },
  ],
};

function isOn(link: SiteLink, services: ServiceSwitches): boolean {
  if (link.needs === undefined) return true;
  return link.needs === "tax" ? anyTaxService(services) : services[link.needs];
}

export function visibleLinks(links: ReadonlyArray<SiteLink>, services: ServiceSwitches): Array<{ href: string; label: string }> {
  return links.filter((link) => isOn(link, services)).map(({ href, label }) => ({ href, label }));
}

/** The header's links: switched-off children drop out, and a group with none left becomes a plain link. */
export function visibleNav(items: ReadonlyArray<NavItem>, services: ServiceSwitches): Array<NavLink> {
  return items
    .filter((item) => isOn(item, services))
    .map(({ href, label, children }) => {
      const shown = children ? visibleLinks(children, services) : [];
      return shown.length > 0 ? { href, label, children: shown } : { href, label };
    });
}
