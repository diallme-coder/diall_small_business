import Link from "next/link";
import { UserButton } from "@clerk/nextjs";
import { getBusiness } from "@/lib/business-settings";
import { NavLinks, type NavItem } from "./NavLinks";

/** Shared frame for the dashboard and admin navigation: sidebar on desktop, top bar on phones. */
export async function ShellNav({ area, items }: { area: string; items: NavItem[] }) {
  const business = await getBusiness();
  return (
    <aside className="no-print border-b border-line bg-white lg:sticky lg:top-0 lg:h-dvh lg:w-64 lg:shrink-0 lg:overflow-y-auto lg:border-b-0 lg:border-r">
      <div className="flex items-center justify-between gap-3 px-4 py-3 lg:flex-col lg:items-start lg:px-5 lg:py-6">
        <div>
          <p className="text-base font-bold text-navy">{business.name}</p>
          <p className="text-sm text-ink-muted">{area}</p>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/" className="inline-flex min-h-11 items-center text-sm font-semibold text-navy underline-offset-2 hover:underline">
            Public site
          </Link>
          <UserButton />
        </div>
      </div>
      <NavLinks items={items} label={`${area} navigation`} />
    </aside>
  );
}
