import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { can } from "../src/lib/permissions";
import {
  buildLookupUrl,
  buildProviderRequest,
  executeProviderRequest,
  failure,
  fingerprintIndicator,
  normalizeVerdict,
  parseIndicatorInput,
  runSecurityLookup,
  type AuditRecord,
  type FetchLike,
  type Indicator,
  type LookupDeps,
  type PermissionCheck,
  type ProviderOutcome,
} from "../src/lib/security-lookup";

/** The declaration every lookup must carry: a security source and a not-personal-data confirmation. */
const DECL = { source: "security_alert", notPersonalData: true } as const;

const KEY = "SENTINEL-PROVIDER-KEY-7f3a";
const AUDIT_KEY = "SENTINEL-AUDIT-KEY-91c2";
const ADMIN = { id: "admin-1", email: "admin@example.com", role: "ADMIN" as const };
const CUSTOMER = { id: "cust-1", email: "customer@example.com", role: "CUSTOMER" as const };
const STAFF = { id: "staff-1", email: "staff@example.com", role: "STAFF" as const };

const SAMPLE_BODY = {
  data: {
    attributes: {
      last_analysis_stats: { malicious: 3, suspicious: 1, harmless: 60, undetected: 20, timeout: 0 },
      reputation: -12,
      last_analysis_date: 1764666000,
      tags: ["<script>alert(1)</script>"],
    },
  },
};

function harness(
  options: {
    check?: PermissionCheck;
    config?: { apiKey: string | null; auditKey: string | null };
    provider?: (indicator: Indicator) => Promise<ProviderOutcome>;
    auditFails?: boolean;
  } = {},
) {
  const audits: AuditRecord[] = [];
  const providerCalls: Indicator[] = [];
  const deps: LookupDeps = {
    checkPermission: async () => options.check ?? { ok: true, user: ADMIN },
    readConfig: () => options.config ?? { apiKey: KEY, auditKey: AUDIT_KEY },
    provider: async (indicator) => {
      providerCalls.push(indicator);
      return options.provider ? options.provider(indicator) : { ok: true, status: 200, body: SAMPLE_BODY };
    },
    audit: async (record) => {
      if (options.auditFails) throw new Error("database unavailable");
      audits.push(record);
    },
    now: () => new Date("2026-12-02T10:00:00Z"),
  };
  return { deps, audits, providerCalls };
}

/** A fetch stub that returns the given responses in order (the last one repeats). Records every call. */
function recordingFetch(...responses: Array<() => Response | Promise<Response>>) {
  const calls: Array<{ url: string; init: RequestInit }> = [];
  const fetchImpl: FetchLike = async (url, init) => {
    calls.push({ url, init });
    const next = responses[Math.min(calls.length - 1, responses.length - 1)];
    return next();
  };
  return { fetchImpl, calls };
}

const json = (status: number, body: unknown) => () =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

function providerOver(fetchImpl: FetchLike): (indicator: Indicator, apiKey: string) => Promise<ProviderOutcome> {
  return (indicator, apiKey) => executeProviderRequest(fetchImpl, buildProviderRequest(indicator, apiKey), { retryDelayMs: 1 });
}

test("staff and admins hold security.lookup, customers and signed-out visitors do not", () => {
  assert.ok(can("ADMIN", "security.lookup"));
  assert.ok(can("STAFF", "security.lookup"));
  assert.ok(!can("CUSTOMER", "security.lookup"));
  assert.ok(!can(null, "security.lookup"));
});

test("a non-admin is denied, makes no provider call, and the denial is audited", async () => {
  for (const actor of [CUSTOMER, STAFF]) {
    const { deps, audits, providerCalls } = harness({ check: { ok: false, reason: "forbidden", actor } });
    const result = await runSecurityLookup(deps, { ...DECL, type: "ip", value: "203.0.113.7" });
    assert.deepEqual(result, failure("forbidden"));
    assert.equal(providerCalls.length, 0);
    assert.equal(audits.length, 1);
    assert.equal(audits[0].action, "security.lookup.denied");
    assert.equal(audits[0].actor?.id, actor.id);
  }
});

test("once a caller is over the denial limit, no more denied rows are written", async () => {
  const { deps, audits, providerCalls } = harness({ check: { ok: false, reason: "forbidden", actor: null } });
  deps.denialLimited = async () => true;
  const result = await runSecurityLookup(deps, { ...DECL, type: "ip", value: "203.0.113.7" });
  assert.deepEqual(result, failure("rate_limited"));
  assert.equal(audits.length, 0);
  assert.equal(providerCalls.length, 0);
});

test("a denial under the limit is still audited", async () => {
  const { deps, audits } = harness({ check: { ok: false, reason: "forbidden", actor: null } });
  deps.denialLimited = async () => false;
  const result = await runSecurityLookup(deps, { ...DECL, type: "ip", value: "203.0.113.7" });
  assert.deepEqual(result, failure("forbidden"));
  assert.equal(audits.length, 1);
});

test("a signed-out caller is denied and the denial is audited with no actor", async () => {
  const { deps, audits, providerCalls } = harness({ check: { ok: false, reason: "unauthenticated", actor: null } });
  const result = await runSecurityLookup(deps, { ...DECL, type: "ip", value: "203.0.113.7" });
  assert.equal(result.ok, false);
  assert.equal(providerCalls.length, 0);
  assert.equal(audits.length, 1);
  assert.equal(audits[0].action, "security.lookup.denied");
  assert.equal(audits[0].actor, null);
});

test("an admin without two-step sign-in is denied before any configuration is read", async () => {
  let configRead = false;
  const { deps, audits } = harness({ check: { ok: false, reason: "mfa_required", actor: ADMIN } });
  deps.readConfig = () => {
    configRead = true;
    return { apiKey: KEY, auditKey: AUDIT_KEY };
  };
  const result = await runSecurityLookup(deps, { ...DECL, type: "ip", value: "203.0.113.7" });
  assert.deepEqual(result, failure("forbidden"));
  assert.equal(configRead, false);
  assert.equal(audits[0].action, "security.lookup.denied");
});

const HOSTILE: Array<{ name: string; input: unknown; reason: string }> = [
  { name: "shell metacharacters", input: { ...DECL, type: "ip", value: "1.1.1.1; rm -rf /" }, reason: "pattern" },
  { name: "shell AND operator", input: { ...DECL, type: "ip", value: "1.1.1.1 && id" }, reason: "pattern" },
  { name: "trailing CRLF", input: { ...DECL, type: "ip", value: "1.1.1.1\r\n" }, reason: "pattern" },
  { name: "LF header injection", input: { ...DECL, type: "ip", value: "1.1.1.1\nHost: evil.com" }, reason: "pattern" },
  { name: "CRLF header injection in domain", input: { ...DECL, type: "domain", value: "example.com\r\nX-Injected: 1" }, reason: "pattern" },
  { name: "NUL byte", input: { ...DECL, type: "domain", value: "example.com\u0000" }, reason: "pattern" },
  { name: "ANSI escape", input: { ...DECL, type: "domain", value: "example.com\u001b[31m" }, reason: "pattern" },
  { name: "path traversal", input: { ...DECL, type: "domain", value: "../../etc/passwd" }, reason: "pattern" },
  { name: "traversal after host", input: { ...DECL, type: "domain", value: "evil.com/../x" }, reason: "pattern" },
  { name: "at sign", input: { ...DECL, type: "domain", value: "a@b.com" }, reason: "pattern" },
  { name: "query string", input: { ...DECL, type: "domain", value: "example.com?x=1" }, reason: "pattern" },
  { name: "fragment", input: { ...DECL, type: "domain", value: "example.com#frag" }, reason: "pattern" },
  { name: "encoded dots", input: { ...DECL, type: "domain", value: "%2e%2e" }, reason: "pattern" },
  { name: "encoded slash", input: { ...DECL, type: "domain", value: "example.com%2F..%2Fx" }, reason: "pattern" },
  { name: "metadata address as a domain", input: { ...DECL, type: "domain", value: "169.254.169.254" }, reason: "pattern" },
  { name: "URL as a domain", input: { ...DECL, type: "domain", value: "http://169.254.169.254/" }, reason: "pattern" },
  { name: "domain sent as ip (wrong type)", input: { ...DECL, type: "ip", value: "example.com" }, reason: "pattern" },
  { name: "ip sent as sha256 (wrong type)", input: { ...DECL, type: "sha256", value: "1.1.1.1" }, reason: "pattern" },
  { name: "octet out of range", input: { ...DECL, type: "ip", value: "1.1.1.256" }, reason: "pattern" },
  { name: "leading space", input: { ...DECL, type: "ip", value: " 1.1.1.1" }, reason: "pattern" },
  { name: "empty value", input: { ...DECL, type: "ip", value: "" }, reason: "pattern" },
  { name: "unicode domain", input: { ...DECL, type: "domain", value: "exämple.com" }, reason: "pattern" },
  { name: "trailing space", input: { ...DECL, type: "ip", value: "1.1.1.1 " }, reason: "pattern" },
  { name: "Kelvin sign that lower-cases to k", input: { ...DECL, type: "domain", value: "Kample.com" }, reason: "pattern" },
  { name: "fullwidth dot", input: { ...DECL, type: "domain", value: "example．com" }, reason: "pattern" },
  { name: "oversized domain", input: { ...DECL, type: "domain", value: "a.".repeat(127) + "com" }, reason: "length" },
  { name: "one megabyte value", input: { ...DECL, type: "ip", value: "1".repeat(1_000_000) }, reason: "length" },
  { name: "unknown type", input: { ...DECL, type: "url", value: "example.com" }, reason: "type" },
  { name: "missing type", input: { value: "1.1.1.1" }, reason: "type" },
  { name: "numeric value", input: { ...DECL, type: "ip", value: 1 }, reason: "type" },
  { name: "caller-supplied key", input: { ...DECL, type: "ip", value: "1.1.1.1", apiKey: "x" }, reason: "unknown_field" },
  { name: "caller-supplied URL", input: { ...DECL, type: "ip", value: "1.1.1.1", url: "https://evil.example/" }, reason: "unknown_field" },
  { name: "caller-supplied host", input: { ...DECL, type: "domain", value: "example.com", host: "evil.example" }, reason: "unknown_field" },
  { name: "caller-supplied actor id", input: { ...DECL, type: "ip", value: "1.1.1.1", actorId: "someone-else" }, reason: "unknown_field" },
  { name: "caller-supplied role", input: { ...DECL, type: "ip", value: "1.1.1.1", role: "ADMIN" }, reason: "unknown_field" },
  { name: "null input", input: null, reason: "type" },
  { name: "string input", input: "1.1.1.1", reason: "type" },
  { name: "array input", input: ["ip", "1.1.1.1"], reason: "type" },
];

test("hostile or malformed input is rejected, the provider is never called, and only the reason is audited", async () => {
  for (const item of HOSTILE) {
    const { deps, audits, providerCalls } = harness();
    const result = await runSecurityLookup(deps, item.input);
    assert.deepEqual(result, failure("invalid_input"), item.name);
    assert.equal(providerCalls.length, 0, item.name);
    assert.equal(audits.length, 1, item.name);
    assert.equal(audits[0].action, "security.lookup.invalid_input", item.name);
    assert.deepEqual(audits[0].details, { reason: item.reason }, item.name);
    // The actor is the signed-in admin, not the input, so it is left out of this check.
    const audited = JSON.stringify({ ...audits[0], actor: null });
    const raw = (item.input as { value?: unknown } | null)?.value;
    if (typeof raw === "string" && raw.length > 3) assert.ok(!audited.includes(raw), `${item.name}: value must not be audited`);
  }
});

test("valid indicators are accepted and normalized", () => {
  assert.deepEqual(parseIndicatorInput({ ...DECL, type: "ip", value: "203.0.113.7" }), { ok: true, source: "security_alert", indicator: { type: "ip", value: "203.0.113.7" } });
  assert.deepEqual(parseIndicatorInput({ ...DECL, type: "domain", value: "Example.COM" }), { ok: true, source: "security_alert", indicator: { type: "domain", value: "example.com" } });
  const hash = "A".repeat(64);
  assert.deepEqual(parseIndicatorInput({ ...DECL, type: "sha256", value: hash }), { ok: true, source: "security_alert", indicator: { type: "sha256", value: hash.toLowerCase() } });
});

test("the request host and path come from code: input cannot change them", () => {
  const request = buildProviderRequest({ type: "domain", value: "example.com" }, KEY);
  assert.equal(request.url, "https://www.virustotal.com/api/v3/domains/example.com");
  assert.equal(buildLookupUrl({ type: "ip", value: "203.0.113.7" }), "https://www.virustotal.com/api/v3/ip_addresses/203.0.113.7");
  assert.equal(buildLookupUrl({ type: "sha256", value: "a".repeat(64) }), `https://www.virustotal.com/api/v3/files/${"a".repeat(64)}`);
  assert.throws(() => buildLookupUrl({ type: "domain", value: "x/../y" }));
});

test("a valid domain reaches only the fixed host, with the key in the header and redirects refused", async () => {
  const { fetchImpl, calls } = recordingFetch(json(200, SAMPLE_BODY));
  const { deps } = harness({ provider: undefined });
  deps.provider = providerOver(fetchImpl);
  const result = await runSecurityLookup(deps, { ...DECL, type: "domain", value: "example.com" });
  assert.equal(result.ok, true);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "https://www.virustotal.com/api/v3/domains/example.com");
  assert.equal(calls[0].init.redirect, "error");
  assert.equal((calls[0].init.headers as Record<string, string>)["x-apikey"], KEY);
  assert.ok(!calls[0].url.includes(KEY));
});

test("a 302 to an internal address is not followed", async () => {
  const { fetchImpl, calls } = recordingFetch(() => new Response(null, { status: 302, headers: { location: "http://169.254.169.254/latest/" } }));
  const outcome = await executeProviderRequest(fetchImpl, buildProviderRequest({ type: "ip", value: "203.0.113.7" }, KEY), { retryDelayMs: 1 });
  assert.deepEqual(outcome, { ok: false, code: "upstream_error" });
  assert.equal(calls.length, 1);
});

test("with the provider key unset, nothing is fetched and the caller learns only not_configured", async () => {
  const { fetchImpl, calls } = recordingFetch(json(200, SAMPLE_BODY));
  const { deps, audits } = harness({ config: { apiKey: null, auditKey: AUDIT_KEY } });
  deps.provider = providerOver(fetchImpl);
  const result = await runSecurityLookup(deps, { ...DECL, type: "ip", value: "203.0.113.7" });
  assert.deepEqual(result, failure("not_configured"));
  assert.equal(calls.length, 0);
  assert.equal(audits[0].action, "security.lookup.not_configured");

  const unsetAudit = harness({ config: { apiKey: KEY, auditKey: null } });
  assert.deepEqual(await runSecurityLookup(unsetAudit.deps, { ...DECL, type: "ip", value: "203.0.113.7" }), failure("not_configured"));
  assert.equal(unsetAudit.providerCalls.length, 0);
});

test("a non-admin learns nothing about configuration: forbidden is answered before not_configured", async () => {
  const { deps, providerCalls } = harness({ check: { ok: false, reason: "forbidden", actor: CUSTOMER }, config: { apiKey: null, auditKey: null } });
  assert.deepEqual(await runSecurityLookup(deps, { ...DECL, type: "ip", value: "203.0.113.7" }), failure("forbidden"));
  assert.equal(providerCalls.length, 0);
});

test("the provider key never appears in the output, the audit rows or the console, even when the transport fails with it", async () => {
  const consoleLines: string[] = [];
  const originals = { error: console.error, warn: console.warn, log: console.log };
  console.error = (...args: unknown[]) => consoleLines.push(args.map(String).join(" "));
  console.warn = (...args: unknown[]) => consoleLines.push(args.map(String).join(" "));
  console.log = (...args: unknown[]) => consoleLines.push(args.map(String).join(" "));
  try {
    const failingFetch: FetchLike = async () => {
      throw new Error(`socket failed while sending ${KEY} ${AUDIT_KEY}`);
    };
    const { deps, audits } = harness();
    deps.provider = providerOver(failingFetch);
    const result = await runSecurityLookup(deps, { ...DECL, type: "ip", value: "203.0.113.7" });
    assert.deepEqual(result, failure("upstream_error"));
    assert.ok(!JSON.stringify(result).includes(KEY));
    assert.ok(!JSON.stringify(audits).includes(KEY));
    assert.ok(!JSON.stringify(audits).includes(AUDIT_KEY));
    assert.ok(!consoleLines.join("\n").includes(KEY));
    assert.ok(!consoleLines.join("\n").includes(AUDIT_KEY));
  } finally {
    Object.assign(console, originals);
  }
});

test("the provider key never appears when the response body echoes it, and upstream text is not shown", async () => {
  const echoing = recordingFetch(json(500, { error: `bad key ${KEY}` }));
  const outcome = await executeProviderRequest(echoing.fetchImpl, buildProviderRequest({ type: "ip", value: "203.0.113.7" }, KEY), { retryDelayMs: 1 });
  assert.deepEqual(outcome, { ok: false, code: "upstream_error" });

  const reflecting = recordingFetch(json(200, { data: { attributes: { last_analysis_stats: { malicious: 1 }, tags: [KEY] } } }));
  const { deps, audits } = harness();
  deps.provider = providerOver(reflecting.fetchImpl);
  const result = await runSecurityLookup(deps, { ...DECL, type: "ip", value: "203.0.113.7" });
  assert.equal(result.ok, true);
  assert.ok(!JSON.stringify(result).includes(KEY));
  assert.ok(!JSON.stringify(audits).includes(KEY));
});

test("the fingerprint is keyed, never equals the raw value, and changes with the key", () => {
  const indicator: Indicator = { type: "ip", value: "203.0.113.7" };
  const fingerprint = fingerprintIndicator(indicator, AUDIT_KEY);
  assert.equal(fingerprint.length, 32);
  assert.notEqual(fingerprint, indicator.value);
  assert.ok(!fingerprint.includes(indicator.value));
  const plainSha = createHash("sha256").update(indicator.value).digest("hex");
  assert.notEqual(fingerprint, plainSha.slice(0, 32));
  assert.equal(fingerprint, fingerprintIndicator(indicator, AUDIT_KEY));
  assert.notEqual(fingerprint, fingerprintIndicator(indicator, "a-different-audit-key"));
});

test("a successful lookup audits the fingerprint and the verdict counts, never the raw value", async () => {
  const { deps, audits } = harness();
  const result = await runSecurityLookup(deps, { ...DECL, type: "ip", value: "203.0.113.7" });
  assert.equal(result.ok, true);
  assert.equal(audits.length, 1);
  assert.equal(audits[0].action, "security.lookup.succeeded");
  assert.equal(audits[0].targetId, fingerprintIndicator({ type: "ip", value: "203.0.113.7" }, AUDIT_KEY));
  assert.ok(!JSON.stringify(audits[0]).includes("203.0.113.7"));
  assert.equal(audits[0].details.malicious, 3);
});

test("a provider timeout returns upstream_timeout, is audited as failed, and is not retried", async () => {
  let attempts = 0;
  const hang: FetchLike = (_url, init) => {
    attempts += 1;
    return new Promise<Response>((_resolve, reject) => {
      init.signal?.addEventListener("abort", () => reject(init.signal?.reason));
    });
  };
  // AbortSignal.timeout timers do not keep the process alive, so hold the loop open while waiting.
  const keepAlive = setInterval(() => undefined, 10);
  let outcome: ProviderOutcome;
  try {
    outcome = await executeProviderRequest(hang, buildProviderRequest({ type: "ip", value: "203.0.113.7" }, KEY), { timeoutMs: 50, retryDelayMs: 1 });
  } finally {
    clearInterval(keepAlive);
  }
  assert.deepEqual(outcome, { ok: false, code: "upstream_timeout" });
  assert.equal(attempts, 1);

  const { deps, audits } = harness({ provider: async () => ({ ok: false, code: "upstream_timeout" }) });
  assert.deepEqual(await runSecurityLookup(deps, { ...DECL, type: "ip", value: "203.0.113.7" }), failure("upstream_timeout"));
  assert.equal(audits[0].action, "security.lookup.failed");
  assert.equal(audits[0].details.code, "upstream_timeout");
});

test("a 5xx is retried once, then the second answer is used", async () => {
  const { fetchImpl, calls } = recordingFetch(json(500, { error: "busy" }), json(200, SAMPLE_BODY));
  const outcome = await executeProviderRequest(fetchImpl, buildProviderRequest({ type: "ip", value: "203.0.113.7" }, KEY), { retryDelayMs: 1 });
  assert.equal(outcome.ok, true);
  assert.equal(calls.length, 2);
});

test("a 429, a 401 or a 403 is not retried and becomes upstream_error", async () => {
  for (const status of [429, 401, 403]) {
    const { fetchImpl, calls } = recordingFetch(json(status, {}));
    const outcome = await executeProviderRequest(fetchImpl, buildProviderRequest({ type: "ip", value: "203.0.113.7" }, KEY), { retryDelayMs: 1 });
    assert.deepEqual(outcome, { ok: false, code: "upstream_error" }, String(status));
    assert.equal(calls.length, 1, String(status));
  }
});

test("a response body over 256 KB is refused", async () => {
  const { fetchImpl } = recordingFetch(() => new Response("x".repeat(300 * 1024), { status: 200 }));
  const outcome = await executeProviderRequest(fetchImpl, buildProviderRequest({ type: "ip", value: "203.0.113.7" }, KEY), { retryDelayMs: 1 });
  assert.deepEqual(outcome, { ok: false, code: "upstream_error" });
});

test("an unknown indicator (404) is a normal result with known false and zero counts", async () => {
  const { fetchImpl } = recordingFetch(json(404, { error: { code: "NotFoundError" } }));
  const outcome = await executeProviderRequest(fetchImpl, buildProviderRequest({ type: "domain", value: "example.com" }, KEY), { retryDelayMs: 1 });
  assert.equal(outcome.ok, true);
  if (!outcome.ok) return;
  const result = normalizeVerdict({ type: "domain", value: "example.com" }, { status: outcome.status, body: outcome.body }, new Date("2026-12-02T10:00:00Z"));
  assert.equal(result.known, false);
  assert.deepEqual(result.verdict, { malicious: 0, suspicious: 0, harmless: 0, undetected: 0, timeout: 0 });
  assert.equal(result.reputation, null);
  assert.equal(result.lastAnalysisAt, null);
});

test("the result is built from numbers only: strings and markup from upstream are dropped, counts are clamped", () => {
  const result = normalizeVerdict(
    { type: "ip", value: "203.0.113.7" },
    {
      status: 200,
      body: {
        data: { attributes: { last_analysis_stats: { malicious: 1e12, suspicious: "<img src=x onerror=alert(1)>", harmless: -5 }, reputation: "<script>", last_analysis_date: 1764666000, names: ["<script>"] } },
      },
    },
    new Date("2026-12-02T10:00:00Z"),
  );
  assert.equal(result.verdict.malicious, 1_000_000);
  assert.equal(result.verdict.suspicious, 0);
  assert.equal(result.verdict.harmless, 0);
  assert.equal(result.reputation, null);
  assert.equal(result.lastAnalysisAt, "2025-12-02T09:00:00.000Z");
  assert.equal(result.checkedAt, "2026-12-02T10:00:00.000Z");
  assert.ok(!JSON.stringify(result).includes("<"));
});

test("if the success audit cannot be written, the result is withheld", async () => {
  const { deps } = harness({ auditFails: true });
  const result = await runSecurityLookup(deps, { ...DECL, type: "ip", value: "203.0.113.7" });
  assert.deepEqual(result, failure("internal_error"));
  assert.equal("verdict" in result, false);
});

test("if the denial audit cannot be written, the caller gets internal_error, not a silent allow", async () => {
  const { deps, providerCalls } = harness({ check: { ok: false, reason: "forbidden", actor: CUSTOMER }, auditFails: true });
  assert.deepEqual(await runSecurityLookup(deps, { ...DECL, type: "ip", value: "203.0.113.7" }), failure("internal_error"));
  assert.equal(providerCalls.length, 0);
});

test("if the invalid-input audit cannot be written, nothing is returned as a success", async () => {
  const { deps, providerCalls } = harness({ auditFails: true });
  assert.deepEqual(await runSecurityLookup(deps, { ...DECL, type: "ip", value: "1.1.1.1\r\n" }), failure("internal_error"));
  assert.equal(providerCalls.length, 0);
});

test("a thrown permission check becomes internal_error with no raw error text", async () => {
  const { deps } = harness();
  deps.checkPermission = async () => {
    throw new Error("clerk session for admin@example.com unavailable");
  };
  const result = await runSecurityLookup(deps, { ...DECL, type: "ip", value: "203.0.113.7" });
  assert.deepEqual(result, failure("internal_error"));
  assert.ok(!JSON.stringify(result).includes("example.com"));
});

test("the page's value patterns and rate_limited text match the server's (no drift between the two)", () => {
  const server = readFileSync(join(__dirname, "..", "src", "lib", "security-lookup.ts"), "utf8");
  const form = readFileSync(join(__dirname, "..", "src", "app", "admin", "security-lookup", "LookupForm.tsx"), "utf8");
  for (const name of ["ip", "domain", "sha256"]) {
    const pattern = new RegExp(`^\\s*${name}: (/.*/),?$`, "m");
    const serverPattern = server.match(pattern)?.[1];
    const formPattern = form.match(pattern)?.[1];
    assert.ok(serverPattern, `${name} pattern found in the server file`);
    assert.equal(formPattern, serverPattern, `${name} pattern must match in both files`);
  }
  assert.deepEqual(failure("rate_limited"), { ok: false, code: "rate_limited", message: "Too many lookups. Wait a few minutes, then try again." });
  assert.ok(form.includes("Too many lookups. Wait a few minutes, then try again."), "the page shows the same rate_limited text");
});

test("a lookup without a source or without the not-personal-data confirmation is rejected before any provider call", async () => {
  const base = { type: "ip", value: "203.0.113.7" };
  const cases: Array<{ name: string; input: unknown }> = [
    { name: "no source", input: { ...base, notPersonalData: true } },
    { name: "unknown source", input: { ...base, source: "customer_upload", notPersonalData: true } },
    { name: "confirmation missing", input: { ...base, source: "security_alert" } },
    { name: "confirmation false", input: { ...base, source: "security_alert", notPersonalData: false } },
    { name: "confirmation as string", input: { ...base, source: "security_alert", notPersonalData: "true" } },
  ];
  for (const { name, input } of cases) {
    const parsed = parseIndicatorInput(input);
    assert.equal(parsed.ok, false, name);
    if (!parsed.ok) assert.equal(parsed.reason, "source", name);
    const { deps, audits, providerCalls } = harness();
    assert.deepEqual(await runSecurityLookup(deps, input), failure("invalid_input"), name);
    assert.equal(providerCalls.length, 0, name);
    assert.equal(audits[0].action, "security.lookup.invalid_input", name);
  }
});

test("the audit row records the declared source category but never the indicator value", async () => {
  const { deps, audits } = harness();
  await runSecurityLookup(deps, { ...DECL, type: "domain", value: "phish.example.net" });
  const serialised = JSON.stringify(audits);
  assert.equal(audits.at(-1)?.details.source, "security_alert");
  assert.ok(!serialised.includes("phish.example.net"));
});
