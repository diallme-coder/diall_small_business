// Two boundaries from the hardening pass: which routes the middleware signs people in for (and which
// guard themselves), and the headers every response carries.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import nextConfig from "../next.config";
import { PROTECTED_PATHS, SELF_GUARDED_ROUTES, isProtectedPath } from "../src/lib/route-access";

const under = (path: string, prefixes: ReadonlyArray<string>) => prefixes.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));

/** Built once; every header test below reads the same entries. */
const headerEntries = nextConfig.headers!();
const globalHeaders = async () => (await headerEntries).find((entry) => entry.source === "/:path*")!.headers;

/** Every route.ts under src/app/api, as the URL path the browser asks for ("[id]" kept as a segment). */
function apiRoutePaths(dir = join(process.cwd(), "src", "app", "api"), urlPath = "/api"): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) return apiRoutePaths(full, `${urlPath}/${entry}`);
    return entry === "route.ts" ? [urlPath] : [];
  });
}

test("the middleware protects the signed-in areas and their APIs", () => {
  for (const path of ["/dashboard", "/dashboard/appointments", "/admin", "/admin/analytics", "/staff-mfa", "/api/documents/abc/download"]) {
    assert.equal(isProtectedPath(path), true, path);
  }
});

test("the public site and the self-guarded APIs are not stopped by middleware", () => {
  // The full API split is proved route by route below; these two are the decisive ones: counting must
  // reach an anonymous visitor, and the cron must reach a caller with only CRON_SECRET.
  for (const path of ["/", "/pricing", "/book", "/track", "/faq", "/services", "/sign-in", "/api/analytics", "/api/cron/appointments"]) {
    assert.equal(isProtectedPath(path), false, path);
  }
  // A prefix is a path segment, not a string prefix.
  assert.equal(isProtectedPath("/administrator"), false);
  assert.equal(isProtectedPath("/api/documents-export"), false);
});

test("every API route is either protected by middleware or listed as self-guarded", () => {
  const routes = apiRoutePaths();
  assert.ok(routes.length > 20, `expected to find the API routes, found ${routes.length}`);
  // Route by route, not by prefix: a new file under /api/chat or /api/workplace must be listed with its
  // own guard before this passes. tests/self-guarded-routes.test.ts then proves the guard is really there.
  const selfGuarded = new Set(SELF_GUARDED_ROUTES.map((entry) => entry.path));

  for (const route of routes) {
    const protectedByMiddleware = under(route, PROTECTED_PATHS);
    assert.ok(protectedByMiddleware || selfGuarded.has(route), `${route} is neither protected nor listed as self-guarded`);
    assert.ok(!(protectedByMiddleware && selfGuarded.has(route)), `${route} is in both lists`);
  }

  for (const path of selfGuarded) {
    assert.ok(routes.includes(path), `${path} is listed as self-guarded but no route file exports it`);
  }
});

test("every response carries the hardening headers", async () => {
  const headers = Object.fromEntries((await globalHeaders()).map((header) => [header.key, header.value]));

  assert.equal(headers["X-Content-Type-Options"], "nosniff");
  assert.equal(headers["X-Frame-Options"], "DENY");
  assert.equal(headers["Referrer-Policy"], "strict-origin-when-cross-origin");
  assert.match(headers["Strict-Transport-Security"]!, /max-age=63072000/);
  assert.match(headers["Strict-Transport-Security"]!, /includeSubDomains/);
  assert.equal(headers["Cross-Origin-Opener-Policy"], "same-origin");
  assert.equal(headers["Cross-Origin-Resource-Policy"], "same-origin");
  assert.equal(headers["X-Permitted-Cross-Domain-Policies"], "none");
  assert.equal(headers["X-DNS-Prefetch-Control"], "off");
  for (const denied of ["camera=()", "microphone=()", "geolocation=()", "payment=()", "usb=()"]) {
    assert.ok(headers["Permissions-Policy"]!.includes(denied), denied);
  }
  assert.equal(nextConfig.poweredByHeader, false);
});

test("the content security policy closes the usual holes", async () => {
  const csp = (await globalHeaders()).find((header) => header.key === "Content-Security-Policy")!.value;
  const directives = Object.fromEntries(
    csp
      .split(";")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const [name, ...sources] = line.split(/\s+/);
        return [name!, sources];
      }),
  ) as Record<string, string[]>;

  assert.deepEqual(directives["default-src"], ["'self'"]);
  assert.deepEqual(directives["object-src"], ["'none'"]);
  assert.deepEqual(directives["frame-ancestors"], ["'none'"]);
  assert.deepEqual(directives["base-uri"], ["'self'"]);
  assert.deepEqual(directives["form-action"], ["'self'"]);
  assert.ok(directives["script-src"]!.includes("'self'"));
  assert.ok(directives["connect-src"]!.includes("'self'"));
  assert.ok(!directives["script-src"]!.includes("*"), "no bare wildcard script source");
});

test("staff and customer areas are kept out of search results, the storefront is not", async () => {
  const entries = await headerEntries;
  const noIndex = entries.filter((entry) => entry.headers.some((header) => header.key === "X-Robots-Tag"));

  assert.deepEqual(noIndex.map((entry) => entry.source).sort(), ["/admin/:path*", "/api/:path*", "/dashboard/:path*", "/staff-mfa"]);
  for (const entry of noIndex) {
    assert.match(entry.headers.find((header) => header.key === "X-Robots-Tag")!.value, /noindex/);
  }
  assert.ok(!entries.find((entry) => entry.source === "/:path*")!.headers.some((header) => header.key === "X-Robots-Tag"), "public pages stay indexable");
});
