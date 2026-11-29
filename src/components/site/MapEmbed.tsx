import { getBusiness } from "@/lib/business-settings";

export async function MapEmbed() {
  const business = await getBusiness();
  const src = `https://www.google.com/maps?q=${encodeURIComponent(business.googleMapsQuery)}&output=embed`;
  return (
    <iframe
      src={src}
      title={`Map showing ${business.name} at ${business.googleMapsQuery}`}
      loading="lazy"
      referrerPolicy="no-referrer-when-downgrade"
      className="h-72 w-full rounded-2xl border border-line bg-mist sm:h-96"
    />
  );
}
