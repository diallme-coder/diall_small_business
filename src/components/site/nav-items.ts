import { anyTaxService, type ServiceSwitches } from "@/lib/business-profile";

/** A link that only shows while its service is switched on. */
type SiteLink = { href: string; label: string; needs?: "tax" | "individualTax" | "shipping" };

export const NAV_ITEMS: ReadonlyArray<SiteLink> = [
  { href: "/services", label: "Services" },
  { href: "/quote", label: "Shipping", needs: "shipping" },
  { href: "/track", label: "Track", needs: "shipping" },
  { href: "/pricing", label: "Pricing" },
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

export function visibleLinks(links: ReadonlyArray<SiteLink>, services: ServiceSwitches): Array<{ href: string; label: string }> {
  return links
    .filter((link) => link.needs === undefined || (link.needs === "tax" ? anyTaxService(services) : services[link.needs]))
    .map(({ href, label }) => ({ href, label }));
}
