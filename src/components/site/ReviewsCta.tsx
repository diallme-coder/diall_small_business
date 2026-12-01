import { getBusiness } from "@/lib/business-settings";
import { buttonClass } from "@/components/ui";
import { Icon } from "./Icon";

const ON_NAVY_OUTLINE = "border-white! bg-transparent! text-white! hover:bg-white/10!";

function ExternalButton({ href, children, variant }: { href: string; children: string; variant: "primary" | "secondary" }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={buttonClass(variant, "lg", variant === "secondary" ? ON_NAVY_OUTLINE : "")}
    >
      {children}
      <Icon name="arrow" />
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  );
}

/** No reviews or ratings are shown: without a reviews link it only points to our Google listing. */
export async function ReviewsCta() {
  const business = await getBusiness();
  const reviewsUrl = business.googleReviewsUrl;
  const mapsSearchUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(business.googleMapsQuery)}`;
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-navy p-6 text-white">
      <div>
        <h3 className="font-display text-xl font-extrabold">{reviewsUrl ? "Worked with us? Tell others." : "Find us on Google"}</h3>
        <p className="mt-1 text-on-navy">
          {reviewsUrl ? "Your honest review on Google helps neighbors find the right help." : "See our location, directions and hours on Google Maps."}
        </p>
      </div>
      <div className="flex flex-wrap gap-3">
        {reviewsUrl ? (
          <>
            <ExternalButton href={reviewsUrl} variant="primary">Read our Google reviews</ExternalButton>
            <ExternalButton href={reviewsUrl} variant="secondary">Leave a review</ExternalButton>
          </>
        ) : (
          <ExternalButton href={mapsSearchUrl} variant="primary">Find us on Google</ExternalButton>
        )}
      </div>
    </div>
  );
}
