import { getBusiness } from "@/lib/business-settings";
import { breadcrumbJsonLd, faqPageJsonLd, localBusinessJsonLd, serializeJsonLd, type JsonLdObject } from "@/lib/site-seo";
import { faqItems } from "./faq-data";

/** One JSON-LD block. Values go through serializeJsonLd so they cannot close the script element. */
function JsonLdScript({ data }: { data: JsonLdObject }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }} />;
}

/** The store itself: address, hours and languages. Rendered once, in the site layout. */
export async function SiteStructuredData() {
  const business = await getBusiness();
  return <JsonLdScript data={localBusinessJsonLd(business)} />;
}

/** The questions on the FAQ page, for "People also ask" style results. */
export async function FaqStructuredData() {
  const data = faqPageJsonLd(faqItems(await getBusiness()));
  if (!data) return null;
  return <JsonLdScript data={data} />;
}

/** The trail shown above an inner page, so search results can show the path instead of the raw URL. */
export function BreadcrumbStructuredData({ trail }: { trail: ReadonlyArray<{ name: string; path: string }> }) {
  if (trail.length < 2) return null;
  return <JsonLdScript data={breadcrumbJsonLd(trail)} />;
}
