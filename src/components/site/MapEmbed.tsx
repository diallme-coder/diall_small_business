import { BUSINESS } from "@/lib/business";

export function MapEmbed() {
  const src = `https://www.google.com/maps?q=${encodeURIComponent(BUSINESS.googleMapsQuery)}&output=embed`;
  return (
    <iframe
      src={src}
      title={`Map showing ${BUSINESS.name} at ${BUSINESS.googleMapsQuery}`}
      loading="lazy"
      referrerPolicy="no-referrer-when-downgrade"
      className="h-72 w-full rounded-2xl border border-line bg-mist sm:h-96"
    />
  );
}
