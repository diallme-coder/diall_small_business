// The public origin used in everything the site publishes about itself: structured data, sitemap,
// robots, canonical metadata and links in customer email. Development may fall back to localhost;
// production must name a real public origin, because a wrong link reaches customers and search engines.

export const DEVELOPMENT_SITE_URL = "http://localhost:3000";

const INVALID_SITE_URL = "NEXT_PUBLIC_SITE_URL must be an absolute http(s) URL, for example https://www.diall.dev.";

const isLoopbackIpv4 = (host: string): boolean => host === "0.0.0.0" || host.startsWith("127.");

const isLocalHost = (hostname: string): boolean => {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "").replace(/\.+$/, "");
  if (
    host === "localhost" ||
    host === "localhost.localdomain" ||
    host.endsWith(".localhost") ||
    host.endsWith(".localhost.localdomain")
  ) {
    return true;
  }
  if (isLoopbackIpv4(host) || host === "::" || host === "::1") return true;
  if (!host.startsWith("::ffff:")) return false;

  // IPv4-mapped IPv6: Node keeps the dotted form or canonicalizes it to two hex groups
  // (::ffff:127.0.0.1 becomes ::ffff:7f00:1).
  const mapped = host.slice("::ffff:".length);
  if (isLoopbackIpv4(mapped)) return true;
  const [highHex, lowHex, ...rest] = mapped.split(":");
  if (rest.length > 0 || highHex === undefined || lowHex === undefined) return false;
  const high = Number.parseInt(highHex, 16);
  const low = Number.parseInt(lowHex, 16);
  return Number.isFinite(high) && Number.isFinite(low) && ((high >> 8) === 127 || (high === 0 && low === 0));
};

/**
 * The site's public origin, without a path or trailing slash. A production deploy without the variable,
 * or pointed at localhost, is a configuration error: throw here instead of publishing broken links.
 */
export function siteUrl(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (!configured) {
    if (process.env.NODE_ENV === "production") {
      throw new Error(
        "NEXT_PUBLIC_SITE_URL is required in production; refusing to fall back to localhost. " +
          "Set it to the public origin, for example https://www.diall.dev.",
      );
    }
    return DEVELOPMENT_SITE_URL;
  }

  let url: URL;
  try {
    url = new URL(configured);
  } catch {
    throw new Error(INVALID_SITE_URL);
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error(INVALID_SITE_URL);
  if (process.env.NODE_ENV === "production" && isLocalHost(url.hostname)) {
    throw new Error(
      "NEXT_PUBLIC_SITE_URL must not point at localhost in production. " +
        "Set it to the public origin, for example https://www.diall.dev.",
    );
  }
  return url.origin;
}
