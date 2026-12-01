import type { MetadataRoute } from "next";

// Public pages only. Account, admin, sign-in and per-customer pages stay out of search results.
const PUBLIC_PATHS = ["/", "/services", "/pricing", "/book", "/quote", "/refund-estimator", "/faq", "/contact", "/privacy", "/terms"];

export default function sitemap(): MetadataRoute.Sitemap {
  const base = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
  return PUBLIC_PATHS.map((path) => ({
    url: `${base}${path}`,
    changeFrequency: path === "/" ? "weekly" : "monthly",
    priority: path === "/" ? 1 : 0.7,
  }));
}
