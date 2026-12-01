import Link from "next/link";
import { Card } from "@/components/ui";
import { getBusiness } from "@/lib/business-settings";
import { SERVICE_LABELS, type ServiceKey } from "@/lib/business-profile";
import { Icon, type IconName } from "./Icon";

/** Each switched-on service gets one tile. Tax services book an appointment; the rest go to the full services page. */
const TILE: Record<Exclude<ServiceKey, "liveChat">, { icon: IconName; href: string }> = {
  individualTax: { icon: "file", href: "/book" },
  businessTax: { icon: "building", href: "/book" },
  itin: { icon: "idcard", href: "/services" },
  bookkeeping: { icon: "book", href: "/services" },
  notary: { icon: "stamp", href: "/services" },
  moneyTransfer: { icon: "money", href: "/services" },
  shipping: { icon: "box", href: "/quote" },
  printing: { icon: "printer", href: "/services" },
};

/** A compact grid of what the office does, so visitors see every service from the first screen. */
export async function ServicesAtAGlance() {
  const { services } = await getBusiness();
  const enabled = (Object.keys(TILE) as Array<keyof typeof TILE>).filter((key) => services[key]);
  if (enabled.length === 0) return null;
  return (
    <section aria-labelledby="glance-heading" className="bg-white py-12 sm:py-16">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <h2 id="glance-heading" className="font-display text-2xl font-extrabold tracking-tight text-navy sm:text-3xl">
          Our services at a glance
        </h2>
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {enabled.map((key) => (
            <li key={key}>
              <Link href={TILE[key].href} className="block h-full rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal">
                <Card className="flex h-full items-center gap-4 p-5 transition hover:shadow-md">
                  <span className="grid size-11 flex-none place-items-center rounded-xl bg-navy text-white">
                    <Icon name={TILE[key].icon} className="size-5" />
                  </span>
                  <span className="font-semibold text-ink">{SERVICE_LABELS[key]}</span>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
