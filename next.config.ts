import type { NextConfig } from "next";

const isProduction = process.env.NODE_ENV === "production";
// The Clerk Frontend API host (custom domain in production), e.g. https://clerk.yourdomain.com.
const clerkFrontendApi = process.env.NEXT_PUBLIC_CLERK_FAPI_URL ?? "";

const clerk = ["https://*.clerk.accounts.dev", clerkFrontendApi];
const turnstile = "https://challenges.cloudflare.com";

function buildContentSecurityPolicy(): string {
  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    // Next.js inlines bootstrap scripts; 'unsafe-eval' is only needed by the dev server.
    "script-src": ["'self'", "'unsafe-inline'", ...(isProduction ? [] : ["'unsafe-eval'"]), ...clerk, turnstile],
    "connect-src": ["'self'", ...clerk, "https://*.r2.cloudflarestorage.com", "https://clerk-telemetry.com"],
    "img-src": ["'self'", "data:", "blob:", "https://img.clerk.com"],
    "style-src": ["'self'", "'unsafe-inline'"],
    "font-src": ["'self'", "data:"],
    "frame-src": ["https://www.google.com", turnstile, ...clerk],
    "worker-src": ["'self'", "blob:"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
  };
  const lines = Object.entries(directives).map(([name, sources]) => `${name} ${sources.filter(Boolean).join(" ")}`);
  if (isProduction) lines.push("upgrade-insecure-requests");
  return lines.join("; ");
}

const securityHeaders = [
  { key: "Content-Security-Policy", value: buildContentSecurityPolicy() },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
