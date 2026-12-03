"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { pageviewName } from "@/lib/analytics";
import { trackPageview } from "@/lib/analytics-client";

/** Counts one view of each public page, on first load and on every client-side navigation. Renders nothing. */
export function SiteAnalytics() {
  const pathname = usePathname();

  useEffect(() => {
    const name = pageviewName(pathname);
    if (name) trackPageview(name);
  }, [pathname]);

  return null;
}
