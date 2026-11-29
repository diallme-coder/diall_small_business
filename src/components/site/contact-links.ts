import type { Business } from "@/lib/business-profile";

/** Links built from the saved business details. */
export function contactLinks(business: Business) {
  return {
    phoneHref: `tel:${business.phoneE164}`,
    whatsappHref: `https://wa.me/${business.whatsapp}`,
    emailHref: `mailto:${business.email}`,
    directionsHref: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(business.googleMapsQuery)}`,
  };
}
