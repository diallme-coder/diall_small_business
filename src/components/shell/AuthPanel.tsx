import Link from "next/link";
import type { ReactNode } from "react";
import { getBusiness } from "@/lib/business-settings";

export async function AuthPanel({ children }: { children: ReactNode }) {
  const business = await getBusiness();
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-mist px-4 py-10">
      <Link href="/" className="text-center">
        <span className="block text-2xl font-bold text-navy">{business.name}</span>
        <span className="block text-sm text-ink-muted">Tax preparation and shipping in the Bronx</span>
      </Link>
      {children}
      <Link href="/" className="inline-flex min-h-11 items-center text-sm font-semibold text-navy underline">
        Back to the public site
      </Link>
    </main>
  );
}
