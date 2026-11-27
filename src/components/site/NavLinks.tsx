"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV_ITEMS } from "./nav-items";

export function NavLinks({ orientation }: { orientation: "row" | "column" }) {
  const pathname = usePathname();
  const layout = orientation === "row" ? "flex items-center gap-1" : "flex flex-col";
  return (
    <ul className={layout}>
      {NAV_ITEMS.map((item) => {
        const current = pathname === item.href;
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              aria-current={current ? "page" : undefined}
              className={`flex min-h-11 items-center rounded-lg px-3 font-semibold transition-colors hover:bg-navy-50 hover:text-navy focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-signal ${current ? "text-navy underline decoration-signal decoration-2 underline-offset-8" : "text-ink-muted"} ${orientation === "column" ? "text-lg" : "text-[15px]"}`}
            >
              {item.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
