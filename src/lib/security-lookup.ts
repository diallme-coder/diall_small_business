// Admin threat-intel lookup: pure logic. No database, no Clerk, no env reads, so it is unit tested
// (tests/security-lookup.test.ts). The server-only shell that wires real dependencies is
// src/app/actions/security-lookup.ts; the provider call is src/lib/threat-intel.ts.
import { createHmac } from "node:crypto";
import { z } from "zod";

export const INDICATOR_TYPES = ["ip", "domain", "sha256"] as const;
export type IndicatorType = (typeof INDICATOR_TYPES)[number];
export type Indicator = { type: IndicatorType; value: string };

export const MAX_VALUE_LENGTH = 253;
const MAX_BODY_BYTES = 256 * 1024;
const MAX_COUNT = 1_000_000;
const MAX_REPUTATION = 1_000_000;
const DEFAULT_TIMEOUT_MS = 5000;
const DEFAULT_RETRY_DELAY_MS = 500;

/** Fixed provider hosts and path prefixes. Input never changes these. */
const PROVIDER_BASE: Record<IndicatorType, string> = {
  ip: "https://www.virustotal.com/api/v3/ip_addresses/",
  domain: "https://www.virustotal.com/api/v3/domains/",
  sha256: "https://www.virustotal.com/api/v3/files/",
};

// Bounded quantifiers only, so no pattern backtracks badly. Values are tested after lower-casing
// (domain, sha256). Whitespace, control characters, "/", "?", "#", "@" and "%" never match.
const PATTERNS: Record<IndicatorType, RegExp> = {
  ip: /^(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(?:\.(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/,
  domain: /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/,
  sha256: /^[a-f0-9]{64}$/,
};

/**
 * Where an indicator may come from. Lookups go to a third-party service that adds the value to its
 * public dataset, so only indicators from these security sources are accepted.
 */
export const INDICATOR_SOURCES = ["security_alert", "phishing_report", "suspicious_file", "threat_research"] as const;
export type IndicatorSource = (typeof INDICATOR_SOURCES)[number];

const IndicatorInput = z
  .object({
    type: z.enum(INDICATOR_TYPES),
    value: z.string().max(MAX_VALUE_LENGTH),
    source: z.enum(INDICATOR_SOURCES),
    // The admin confirms the value is not customer or personal information.
    notPersonalData: z.literal(true),
  })
  .strict();

export type InvalidReason = "type" | "length" | "pattern" | "unknown_field" | "source";

/**
 * Checks the shape first (strict: no extra fields), then the length, then the per-type pattern.
 * Input is not trimmed: leading or trailing whitespace, including CR and LF, is rejected.
 */
export function parseIndicatorInput(
  input: unknown,
): { ok: true; indicator: Indicator; source: IndicatorSource } | { ok: false; reason: InvalidReason } {
  if (typeof input !== "object" || input === null || Array.isArray(input)) return { ok: false, reason: "type" };
  const rawValue = (input as { value?: unknown }).value;
  if (typeof rawValue === "string" && rawValue.length > MAX_VALUE_LENGTH) return { ok: false, reason: "length" };
  const parsed = IndicatorInput.safeParse(input);
  if (!parsed.success) {
    const unknownField = parsed.error.issues.some((issue) => issue.code === "unrecognized_keys");
    if (unknownField) return { ok: false, reason: "unknown_field" };
    // The shape error comes first. The source check is reported only when it is the sole problem.
    const isSourceIssue = (issue: { path: PropertyKey[] }) => issue.path[0] === "source" || issue.path[0] === "notPersonalData";
    const issues = parsed.error.issues;
    const onlySourceProblem = issues.length > 0 && issues.every(isSourceIssue);
    return { ok: false, reason: onlySourceProblem ? "source" : "type" };
  }
  const type = parsed.data.type;
  // ASCII-only case folding: toLowerCase() maps some non-ASCII characters (e.g. U+212A) to ASCII, which
  // would let Unicode input through. The design rejects Unicode, so only A-Z are folded.
  const value = type === "ip" ? parsed.data.value : parsed.data.value.replace(/[A-Z]/g, (c) => c.toLowerCase());
  if (!PATTERNS[type].test(value)) return { ok: false, reason: "pattern" };
  return { ok: true, indicator: { type, value }, source: parsed.data.source };
}

/** The request URL: a fixed prefix plus one encoded path segment. Refuses any value that is not valid. */
export function buildLookupUrl(indicator: Indicator): string {
  if (!PATTERNS[indicator.type].test(indicator.value)) throw new Error("indicator failed validation");
  return PROVIDER_BASE[indicator.type] + encodeURIComponent(indicator.value);
}

export type ProviderRequest = { url: string; init: RequestInit };

/** The key travels only in the x-apikey header. Redirects are errors, and the response is not cached. */
export function buildProviderRequest(indicator: Indicator, apiKey: string): ProviderRequest {
  if (apiKey.length === 0) throw new Error("missing provider key");
  return {
    url: buildLookupUrl(indicator),
    init: {
      method: "GET",
      headers: { accept: "application/json", "x-apikey": apiKey },
      redirect: "error",
      cache: "no-store",
    },
  };
}

export type FetchLike = (url: string, init: RequestInit) => Promise<Response>;

export type ProviderOutcome =
  | { ok: true; status: 200 | 404; body: unknown }
  | { ok: false; code: "upstream_timeout" | "upstream_error" };

function isTimeoutError(error: unknown): boolean {
  const name = (error as { name?: unknown } | null)?.name;
  return name === "TimeoutError" || name === "AbortError";
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Reads the body up to the cap. Returns null when it is larger than the cap. */
async function readCappedText(response: Response): Promise<string | null> {
  const declared = Number(response.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) return null;
  if (!response.body) return "";
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_BODY_BYTES) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString("utf8");
}

/**
 * One outbound call under one overall deadline (default 5 s). One retry after a delay, on a 5xx
 * or a network error only. Never retries a timeout, a 4xx or a 429. Never returns or logs upstream text.
 */
export async function executeProviderRequest(
  fetchImpl: FetchLike,
  request: ProviderRequest,
  options: { timeoutMs?: number; retryDelayMs?: number } = {},
): Promise<ProviderOutcome> {
  const totalMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const retryDelayMs = options.retryDelayMs ?? DEFAULT_RETRY_DELAY_MS;
  const started = Date.now();
  const canRetry = (remaining: number) => remaining > retryDelayMs + 100;

  for (let attempt = 1; attempt <= 2; attempt++) {
    const remaining = totalMs - (Date.now() - started);
    if (remaining <= 0) return { ok: false, code: "upstream_timeout" };

    let response: Response;
    try {
      response = await fetchImpl(request.url, { ...request.init, signal: AbortSignal.timeout(remaining) });
    } catch (error) {
      if (isTimeoutError(error)) return { ok: false, code: "upstream_timeout" };
      if (attempt === 1 && canRetry(remaining)) {
        await sleep(retryDelayMs);
        continue;
      }
      return { ok: false, code: "upstream_error" };
    }

    if (response.status === 404) {
      await response.body?.cancel().catch(() => undefined);
      return { ok: true, status: 404, body: null };
    }
    if (response.status >= 500 && attempt === 1 && canRetry(remaining)) {
      await response.body?.cancel().catch(() => undefined);
      await sleep(retryDelayMs);
      continue;
    }
    if (!response.ok) {
      await response.body?.cancel().catch(() => undefined);
      return { ok: false, code: "upstream_error" };
    }

    try {
      const text = await readCappedText(response);
      if (text === null) return { ok: false, code: "upstream_error" };
      return { ok: true, status: 200, body: JSON.parse(text) as unknown };
    } catch (error) {
      return { ok: false, code: isTimeoutError(error) ? "upstream_timeout" : "upstream_error" };
    }
  }
  return { ok: false, code: "upstream_error" };
}

export type VerdictCounts = { malicious: number; suspicious: number; harmless: number; undetected: number; timeout: number };

export type LookupSuccess = {
  ok: true;
  indicator: Indicator;
  source: "VirusTotal";
  checkedAt: string;
  known: boolean;
  verdict: VerdictCounts;
  reputation: number | null;
  lastAnalysisAt: string | null;
};

export type LookupFailureCode =
  | "forbidden"
  | "invalid_input"
  | "not_configured"
  | "rate_limited"
  | "upstream_timeout"
  | "upstream_error"
  | "internal_error";

export type LookupFailure = { ok: false; code: LookupFailureCode; message: string };
export type LookupResult = LookupSuccess | LookupFailure;

/** Fixed text only. Upstream text never reaches the page. */
const FAILURE_MESSAGES: Record<LookupFailureCode, string> = {
  forbidden: "You do not have access to this lookup.",
  invalid_input: "Enter a valid IPv4 address, domain name or SHA-256 hash.",
  not_configured: "Threat-intel lookups are not set up on this site.",
  rate_limited: "Too many lookups. Wait a few minutes, then try again.",
  upstream_timeout: "The lookup service did not answer in time. Try again later.",
  upstream_error: "The lookup service could not complete the request. Try again later.",
  internal_error: "The lookup could not be completed safely. Try again later.",
};

export function failure(code: LookupFailureCode): LookupFailure {
  return { ok: false, code, message: FAILURE_MESSAGES[code] };
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function clampCount(value: unknown): number {
  return typeof value === "number" && Number.isInteger(value) ? Math.min(Math.max(value, 0), MAX_COUNT) : 0;
}

/**
 * Copies only numeric fields the page shows. Strings from the provider (names, tags, messages) are
 * dropped, so nothing upstream can inject markup. The provider's field names are checked against the
 * live API before launch (design R-8).
 */
export function normalizeVerdict(indicator: Indicator, outcome: { status: 200 | 404; body: unknown }, checkedAt: Date): LookupSuccess {
  const attributes = asRecord(asRecord(asRecord(outcome.body)?.data)?.attributes);
  const stats = asRecord(attributes?.last_analysis_stats);
  const reputation = attributes?.reputation;
  const analysisSeconds = attributes?.last_analysis_date;
  const lastAnalysis =
    typeof analysisSeconds === "number" && Number.isFinite(analysisSeconds) ? new Date(analysisSeconds * 1000) : null;
  return {
    ok: true,
    indicator: { type: indicator.type, value: indicator.value },
    source: "VirusTotal",
    checkedAt: checkedAt.toISOString(),
    known: outcome.status === 200,
    verdict: {
      malicious: clampCount(stats?.malicious),
      suspicious: clampCount(stats?.suspicious),
      harmless: clampCount(stats?.harmless),
      undetected: clampCount(stats?.undetected),
      timeout: clampCount(stats?.timeout),
    },
    reputation:
      typeof reputation === "number" && Number.isInteger(reputation)
        ? Math.min(Math.max(reputation, -MAX_REPUTATION), MAX_REPUTATION)
        : null,
    lastAnalysisAt: lastAnalysis && !Number.isNaN(lastAnalysis.getTime()) ? lastAnalysis.toISOString() : null,
  };
}

/** Keyed fingerprint for the audit row. Plain hashes can be reversed for IPv4 (about 4.3 billion values). */
export function fingerprintIndicator(indicator: Indicator, auditKey: string): string {
  return createHmac("sha256", auditKey).update(`${indicator.type}\n${indicator.value}`).digest("hex").slice(0, 32);
}

export type ActorRecord = { id: string; email: string; role: "CUSTOMER" | "STAFF" | "ADMIN" };
export type DenyReason = "unauthenticated" | "forbidden" | "mfa_required";
export type PermissionCheck = { ok: true; user: ActorRecord } | { ok: false; reason: DenyReason; actor: ActorRecord | null };

export type LookupAuditAction =
  | "security.lookup.denied"
  | "security.lookup.invalid_input"
  | "security.lookup.not_configured"
  | "security.lookup.succeeded"
  | "security.lookup.failed";

export type AuditDetails = Record<string, string | number | boolean | null>;

export type AuditRecord = {
  actor: ActorRecord | null;
  action: LookupAuditAction;
  summary: string;
  targetId: string | null;
  details: AuditDetails;
};

export type LookupDeps = {
  checkPermission: () => Promise<PermissionCheck>;
  readConfig: () => { apiKey: string | null; auditKey: string | null };
  provider: (indicator: Indicator, apiKey: string) => Promise<ProviderOutcome>;
  /** Must throw when the row cannot be written. */
  audit: (record: AuditRecord) => Promise<void>;
  now: () => Date;
  /** Returns true when this caller has sent too many denied attempts. Stops anonymous audit flooding. */
  denialLimited?: () => Promise<boolean>;
};

async function writeAudit(deps: LookupDeps, record: AuditRecord): Promise<boolean> {
  try {
    await deps.audit(record);
    return true;
  } catch {
    return false;
  }
}

/**
 * Order: permission, then audit a denial, then validate and audit invalid input, then the
 * configuration check, then one provider call, then audit the outcome. Every branch writes exactly
 * one audit row. If an audit write fails, the result is withheld (internal_error). Never throws.
 */
export async function runSecurityLookup(deps: LookupDeps, input: unknown): Promise<LookupResult> {
  try {
    const check = await deps.checkPermission();
    if (!check.ok) {
      // Over the denial limit: no row is written, so a flood cannot fill the audit log.
      if (deps.denialLimited && (await deps.denialLimited())) return failure("rate_limited");
      const written = await writeAudit(deps, {
        actor: check.actor,
        action: "security.lookup.denied",
        summary: "Denied a security lookup",
        targetId: null,
        details: { reason: check.reason },
      });
      return written ? failure("forbidden") : failure("internal_error");
    }
    const actor = check.user;

    const parsed = parseIndicatorInput(input);
    if (!parsed.ok) {
      const written = await writeAudit(deps, {
        actor,
        action: "security.lookup.invalid_input",
        summary: "Rejected a security lookup: invalid input",
        targetId: null,
        details: { reason: parsed.reason },
      });
      return written ? failure("invalid_input") : failure("internal_error");
    }
    const { indicator, source } = parsed;

    const { apiKey, auditKey } = deps.readConfig();
    if (!apiKey || !auditKey) {
      const written = await writeAudit(deps, {
        actor,
        action: "security.lookup.not_configured",
        summary: "Security lookup is not configured",
        targetId: null,
        details: { type: indicator.type },
      });
      return written ? failure("not_configured") : failure("internal_error");
    }

    const fingerprint = fingerprintIndicator(indicator, auditKey);
    let outcome: ProviderOutcome;
    try {
      outcome = await deps.provider(indicator, apiKey);
    } catch {
      outcome = { ok: false, code: "upstream_error" };
    }

    if (!outcome.ok) {
      const written = await writeAudit(deps, {
        actor,
        action: "security.lookup.failed",
        summary: `Security lookup failed (${indicator.type}, fingerprint ${fingerprint.slice(0, 6)}…)`,
        targetId: fingerprint,
        details: { type: indicator.type, source, code: outcome.code },
      });
      return written ? failure(outcome.code) : failure("internal_error");
    }

    const result = normalizeVerdict(indicator, outcome, deps.now());
    const written = await writeAudit(deps, {
      actor,
      action: "security.lookup.succeeded",
      summary: `Looked up ${indicator.type} (fingerprint ${fingerprint.slice(0, 6)}…)`,
      targetId: fingerprint,
      details: {
        type: indicator.type,
        source,
        known: result.known,
        malicious: result.verdict.malicious,
        suspicious: result.verdict.suspicious,
        harmless: result.verdict.harmless,
        undetected: result.verdict.undetected,
        timeout: result.verdict.timeout,
      },
    });
    return written ? result : failure("internal_error");
  } catch {
    return failure("internal_error");
  }
}
