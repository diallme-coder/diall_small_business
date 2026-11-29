import Link from "next/link";
import { getBusiness } from "@/lib/business-settings";
import { ButtonLink } from "@/components/ui";

export default async function NotFound() {
  const business = await getBusiness();
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col items-center justify-center gap-4 px-4 text-center">
      <p className="text-sm font-semibold uppercase tracking-wide text-signal">Error 404</p>
      <h1 className="text-3xl font-bold text-navy">We could not find that page</h1>
      <p className="text-ink-muted">
        The link may be old or mistyped. Try the home page, or call us at{" "}
        <a className="font-semibold text-navy underline" href={`tel:${business.phoneE164}`}>{business.phone}</a>.
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <ButtonLink href="/">Go to the home page</ButtonLink>
        <ButtonLink href="/contact" variant="secondary">Contact us</ButtonLink>
      </div>
      <Link href="/track" className="text-sm font-semibold text-navy underline">Track a package</Link>
    </main>
  );
}
