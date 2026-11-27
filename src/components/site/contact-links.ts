import { BUSINESS } from "@/lib/business";

export const phoneHref = `tel:${BUSINESS.phoneE164}`;
export const whatsappHref = `https://wa.me/${BUSINESS.whatsappE164}`;
export const emailHref = `mailto:${BUSINESS.email}`;
export const directionsHref = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(BUSINESS.googleMapsQuery)}`;
