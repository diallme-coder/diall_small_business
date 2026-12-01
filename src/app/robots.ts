import type { MetadataRoute } from "next";

// Keep search engines out of signed-in areas and APIs; point them at the sitemap.
export default function robots(): MetadataRoute.Robots {
  const base = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/dashboard", "/api/", "/staff-mfa", "/sign-in", "/sign-up", "/track", "/unsubscribe"],
    },
    sitemap: `${base}/sitemap.xml`,
  };
}
