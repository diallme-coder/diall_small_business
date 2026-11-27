export const NAV_ITEMS = [
  { href: "/services", label: "Services" },
  { href: "/quote", label: "Shipping" },
  { href: "/track", label: "Track" },
  { href: "/pricing", label: "Pricing" },
  { href: "/contact", label: "Contact" },
] as const;

export const FOOTER_LINKS = {
  services: [
    { href: "/book", label: "Book a tax appointment" },
    { href: "/refund-estimator", label: "Refund estimator" },
    { href: "/quote", label: "Shipping quote" },
    { href: "/track", label: "Track a package" },
    { href: "/services", label: "All services" },
  ],
  company: [
    { href: "/pricing", label: "Pricing" },
    { href: "/faq", label: "FAQ" },
    { href: "/contact", label: "Contact us" },
    { href: "/privacy", label: "Privacy policy" },
    { href: "/terms", label: "Terms of service" },
  ],
} as const;
