"use client";

import { BUSINESS } from "@/lib/business";
import { Button, ButtonLink } from "@/components/ui";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col items-center justify-center gap-4 px-4 text-center">
      <h1 className="text-3xl font-bold text-navy">Something went wrong</h1>
      <p className="text-ink-muted">
        Sorry, that did not work. Please try again. If it keeps happening, call us at{" "}
        <a className="font-semibold text-navy underline" href={`tel:${BUSINESS.phoneE164}`}>{BUSINESS.phoneDisplay}</a>.
      </p>
      {error.digest && <p className="text-xs text-ink-muted">Reference: {error.digest}</p>}
      <div className="flex flex-wrap justify-center gap-3">
        <Button onClick={reset}>Try again</Button>
        <ButtonLink href="/" variant="secondary">Go to the home page</ButtonLink>
      </div>
    </main>
  );
}
