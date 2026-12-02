# Security lookup: design

Status: design only. No application code written. Date: 2026-12-02.

Scope: an admin-only, read-only threat-intel lookup of one indicator (IPv4 address, domain name, or SHA-256 file hash). Nothing changes on any live system. No blocking, isolation or key rotation in this build.

## 0. Code facts that change the brief

These were checked in the source and shape the design.

1. `requirePermission` (src/lib/auth.ts) redirects on denial. It does not return a structured error and does not write an audit row. The lookup needs a non-redirecting check that returns `forbidden` and audits the denial. Add `checkPermission` next to it. Leave `requirePermission` unchanged.
2. `hasTwoFactor` in src/lib/auth.ts is a non-exported `cache` function. The MFA gate in `checkPermission` must live in auth.ts, or `hasTwoFactor` must be exported.
3. `logActivity` (src/lib/activity.ts) never throws; on failure it writes to the console. For this feature the audit write must fail closed, so add `logAuditStrict` that throws.
4. `ActivityArea` and `ACTIVITY_AREAS` live in src/lib/activity-rules.ts, not activity.ts. Add `security: "Security lookups"` there.
5. The rate limiter in src/lib/rate-limit.ts is in-memory and per instance. It cannot be the lookup quota. The quota is derived from the `AuditEvent` table instead (section 6).
6. `AuditEvent` has no database-level immutability. The app role can UPDATE and DELETE it today (section 7, risk R-1).

## 1. Architecture and file list

Flow: admin page (client form) calls one server action. The action checks permission, validates input, checks quota and configuration, calls one fixed host, normalizes the result, writes the audit row, and returns a typed result. The browser never talks to the provider.

New files:

| Path | Purpose |
|---|---|
| `docs/security-lookup-design.md` | This document. |
| `src/lib/threat-intel/indicator.ts` | Zod schema (strict), per-type value patterns, normalization. Pure, no I/O. |
| `src/lib/threat-intel/client.ts` | `server-only`. Fixed-host URL builder, key read from env, `fetch` with timeout, size cap, response allowlist. |
| `src/lib/threat-intel/fingerprint.ts` | `server-only`. Keyed fingerprint of the normalized indicator for the audit row (section 6). |
| `src/app/actions/security-lookup.ts` | `"use server"`. `lookupIndicator(input: unknown)`. The only entry point. |
| `src/app/admin/security/lookup/page.tsx` | Calls `checkPermission` / `requirePermission("security.lookup")`, renders the form and the not-configured state. |
| `src/app/admin/security/lookup/LookupForm.tsx` | Client component. Type selector and one text box. No key field. |
| `src/lib/threat-intel/indicator.test.ts` | Pattern and injection tests (section 5). |
| `src/lib/threat-intel/client.test.ts` | Fixed host, redirect, timeout, size cap, key-leak tests with `fetch` mocked. |
| `src/app/actions/security-lookup.test.ts` | Permission, quota, audit-ordering and error-code tests with db and fetch mocked. |

Changed files:

| Path | Change |
|---|---|
| `src/lib/permissions.ts` | Add `"security.lookup": ["ADMIN"]`. Update `ROLE_DESCRIPTION.ADMIN`. |
| `src/lib/auth.ts` | Add exported `checkPermission(permission)` returning `{ ok, user }` or `{ ok: false, reason }`. Export or wrap the 2FA check. Do not change `requirePermission`. |
| `src/lib/activity-rules.ts` | Add `security` area. |
| `src/lib/activity.ts` | Add `logAuditStrict(entry)` that throws on write failure. Do not change `logActivity`. |
| `src/components/shell/AdminNav.tsx` | Show the link only when `can(role, "security.lookup")`. This is navigation only, not a control. |
| `.env.example` (or the env docs in use) | Document `THREAT_INTEL_API_KEY` and `THREAT_INTEL_AUDIT_KEY`. |

No Prisma schema change and no migration in this build. The DB-level audit grant in R-1 is a separate ops task.

## 2. API contract

Server action (the only server entry point; no route handler):

```ts
export async function lookupIndicator(input: unknown): Promise<LookupResult>;
```

The action takes no key, no URL, no host, no actor id. Any field other than `type` and `value` is rejected.

Input schema (zod, `.strict()`):

```ts
const IndicatorInput = z.object({
  type: z.enum(["ip", "domain", "sha256"]),
  value: z.string().max(253),   // length checked before any pattern runs
}).strict();
```

Per-type rules, applied after `trim()` and before any outbound call:

| type | Pattern (bounded quantifiers) | Normalization |
|---|---|---|
| `ip` | IPv4 dotted quad only, each octet `25[0-5]\|2[0-4]\d\|1?\d?\d`. No IPv6 in this build. | none |
| `domain` | Labels `[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?`, at least one dot, TLD `[a-z]{2,63}`, total length 253 or less. Punycode (`xn--`) allowed; Unicode rejected. | lower-case |
| `sha256` | `^[a-f0-9]{64}$` (case-insensitive). | lower-case |

Output:

```ts
type LookupResult =
  | {
      ok: true;
      indicator: { type: "ip" | "domain" | "sha256"; value: string };  // normalized, echoed
      source: "VirusTotal";
      checkedAt: string;                 // ISO 8601, UTC, set by the server
      known: boolean;                    // false when the provider has no record (HTTP 404)
      verdict: { malicious: number; suspicious: number; harmless: number; undetected: number; timeout: number };
      reputation: number | null;
      lastAnalysisAt: string | null;     // ISO 8601, UTC
    }
  | {
      ok: false;
      code: "forbidden" | "invalid_input" | "not_configured" | "rate_limited"
          | "upstream_timeout" | "upstream_error" | "internal_error";
      message: string;                   // fixed text from a map in the action, never upstream text
    };
```

Error codes: the five in the brief (`forbidden`, `invalid_input`, `not_configured`, `upstream_timeout`, `upstream_error`) plus two I had to add. **Approval needed:** `rate_limited` (quota exceeded) and `internal_error` (audit write failed, so the result is withheld). Neither fits the five.

Messages are fixed strings. `invalid_input` never echoes the submitted value.

## 3. Data flow

1. **Browser to action.** The form posts `{ type, value }`. Next.js server-action transport. Trust boundary 1: everything from here is attacker-controllable.
2. **Permission.** `checkPermission("security.lookup")` reads the Clerk session and the `User.role` row on the server. It also enforces the two-step sign-in rule for staff in production. On failure: audit `security.lookup.denied` (actor or `GUEST`), return `forbidden`. No outbound call.
3. **Quota.** Count `AuditEvent` rows with action prefix `security.lookup.` for this actor in the last hour (limit 30), and for all actors in the last minute (limit `THREAT_INTEL_MAX_PER_MINUTE`, default 4). Over either limit: audit `rate_limited`, return `rate_limited`.
4. **Validate.** `IndicatorInput.safeParse(input)`. On failure: audit `invalid_input` with the reason class only, return `invalid_input`. Normalize the value.
5. **Configuration.** Read `process.env.THREAT_INTEL_API_KEY` and `THREAT_INTEL_AUDIT_KEY`. If either is unset: audit `not_configured`, return `not_configured`. No outbound call.
6. **Outbound call (trust boundary 2).** The URL is built as:
   `BASE[type] + encodeURIComponent(normalizedValue)`
   where `BASE` is a `const` object of three fixed strings, each starting `https://www.virustotal.com/api/v3/` and ending in `ip_addresses/`, `domains/` or `files/`. The host and path prefix come from code only. The user value is one path segment, after the pattern has already excluded `/`, `?`, `#`, `@`, `%`, whitespace and control characters. The key goes only in the `x-apikey` request header. Options: `redirect: "error"`, `cache: "no-store"`, `signal: AbortSignal.timeout(5000)`. One retry, after 500 ms, on 5xx or network error only. No retry on 429 or timeout.
7. **Response handling.** HTTP 404 becomes `known: false` with zero counts. 401 and 403 become `upstream_error` (the key is wrong, but the message does not say so). 429 becomes `upstream_error` with "The lookup service is busy. Try again later." Body is read with a 256 KB cap and parsed as JSON. Only allowlisted fields are copied into the result (section 5, T-05). Numbers are checked with `Number.isInteger` and clamped to 0 to 1,000,000.
8. **Audit (fail closed).** `logAuditStrict` writes `security.lookup.succeeded` (or `failed` with the code). If the write throws, return `internal_error` and drop the result.
9. **Response.** Typed `LookupResult`. The page renders each field as text. No `dangerouslySetInnerHTML`.

Where the user controls nothing: host, path prefix, HTTP method, headers other than the value of `x-apikey` (which the user never sets), redirect target, and the API key.

## 4. RBAC matrix

| Permission | CUSTOMER (stored as USER) | STAFF | ADMIN |
|---|---|---|---|
| `security.lookup` | No | No | Yes |

What each sees:

| Role | Opens `/admin/security/lookup` | Calls `lookupIndicator` | Sees in activity history |
|---|---|---|---|
| CUSTOMER | Redirect to `/dashboard` (existing `requirePermission` behavior). | `forbidden`, audited as `denied`. Never learns whether the key is set. | Nothing. |
| STAFF | Redirect to `/admin` (existing behavior). Admin nav link hidden. | `forbidden`, audited as `denied`. | Nothing. |
| ADMIN | Form. If the key is unset, a "not configured" state with no key details. | Result or the code above. | Own and other admins' lookup rows (`activity.view`). |

The check is in the action. The page redirect and the nav link are convenience only.

Role source: `User.role` in Postgres, changed only through `setUserRole` (`users.manageRoles`, ADMIN). `ADMIN_EMAILS` also promotes at sign-in (existing behavior, unchanged here; see R-7).

## 5. Threat model (STRIDE)

Each row names the test that proves the mitigation. Test IDs are for the red-team phase.

**Privilege escalation and spoofing**

| ID | Threat | Mitigation | Proving test |
|---|---|---|---|
| T-01 | A non-admin calls the action directly (the action ID is reachable by POST). | `checkPermission` inside the action, before any other work. | Call as CUSTOMER and as STAFF: `forbidden`, `fetch` spy called 0 times, one `denied` row. |
| T-02 | Staff without two-step sign-in (production) calls the action. | The same MFA rule as `requirePermission`, in `checkPermission`. | Mock `hasTwoFactor` false with `REQUIRE_STAFF_MFA=true`: `forbidden`. |
| T-03 | Permission drift: a future edit grants `security.lookup` to STAFF. | Exact matrix test. | `can(role, "security.lookup")` equals ADMIN only, for all three roles. |
| T-04 | Client-supplied actor or role in the request. | Actor always from `getCurrentUser()`. Schema is strict, so `actorId` or `role` is rejected. | Payload with `actorId: "x"`: `invalid_input`, audit row shows the real actor. |

**Tampering and injection**

| ID | Threat | Mitigation | Proving test |
|---|---|---|---|
| T-05 | SSRF or path injection through `value` (`evil.com/../x`, `a@b`, `%2e%2e`, `?`, `#`). | Per-type pattern, length first, `encodeURIComponent`, host and prefix from code. | Table of 40+ hostile strings: all `invalid_input`; `fetch` never called. A valid domain: the requested URL equals `BASE.domain + encodeURIComponent(value)`. |
| T-06 | Open redirect at the provider leads to an internal address (`169.254.169.254`). | `redirect: "error"`. | Mock a 302 to an internal address: `upstream_error`; second `fetch` never called. |
| T-07 | Mass assignment: caller sends `apiKey`, `url`, `host`. | `.strict()` schema. | Each extra field: `invalid_input`; `fetch` not called. |
| T-08 | Header or log injection through CR, LF, NUL or ANSI in `value`. | Value never placed in a header. Pattern excludes control characters. Audit summary is built from fixed templates. | `value` with `\r\n` and `\u001b[31m`: `invalid_input`; no audit row contains them. |
| T-09 | Upstream response injects HTML, script or oversized data into the page. | Allowlist of numeric fields only. Tags and names are not copied. Body cap 256 KB. React text rendering. | Mock a body with `<script>` in every string field and 2 MB total: result has no such string; 2 MB gives `upstream_error`. |
| T-10 | Upstream redirects a 404 or error page with a reflected string. | Error text is never used; messages come from the fixed map. | Mock an upstream error body containing a sentinel string: sentinel absent from the response and the audit row. |

**Secret leakage**

| ID | Threat | Mitigation | Proving test |
|---|---|---|---|
| I-01 | The API key appears in a response, an audit row, or a console line. | Key read only where the header is built. Thrown errors are mapped to codes before logging; log only the error class name. | Set a sentinel key; force `fetch` to throw an error whose message contains it. The sentinel must not appear in the response, the `AuditEvent` row, or captured `console.error` output. |
| I-02 | The key is entered in the UI or sent to chat. | No key field in the form; schema rejects `apiKey`. | Rendered form has no `input` other than type and value; T-07 test. |
| I-03 | A non-admin learns whether the feature is configured. | `forbidden` is checked before the configuration check. | CUSTOMER call with key unset: `forbidden`, not `not_configured`. |
| I-04 | Raw customer data (domain or IP of a client) ends up in the audit table or in logs. | Audit stores type and keyed fingerprint only (section 6). Invalid input stores no value. | Invalid 10 KB input: audit `details` has a reason class and no value; summary 300 characters or fewer. |

**Denial of service and cost**

| ID | Threat | Mitigation | Proving test |
|---|---|---|---|
| D-01 | Provider hangs and holds the request open. | 5 s total timeout. One retry, 5xx only. | Never-resolving `fetch`: `upstream_timeout` within 6 s. |
| D-02 | One admin, or a script run by one admin, exhausts the provider quota and the key's budget. | Per-actor limit 30 per hour and a global limit per minute, both counted from `AuditEvent`. | 31st call in an hour: `rate_limited`; `fetch` count unchanged. |
| D-03 | Non-admin floods the audit table with `denied` rows. | Per-IP limit before the `denied` write, using `recordHitAndCheckLimit`. Known limit: in-memory, per instance (R-3). | 100 denied calls from one IP: after the limit, no new `denied` rows. |
| D-04 | Very large or pathological input slows validation. | Length check before any pattern; bounded quantifiers, so no catastrophic backtracking. | 1 MB `value`: `invalid_input` in under 50 ms. |

**Repudiation and audit tampering**

| ID | Threat | Mitigation | Proving test |
|---|---|---|---|
| R-T-01 | A denied or failed attempt leaves no trace. | Every branch writes one row before it returns. Audit writes use `logAuditStrict`. | Each of the six outcomes produces exactly one row (section 6). |
| R-T-02 | Audit write fails silently and the lookup runs anyway. | Pre-call quota row is written strictly. If the write fails, return `internal_error` and make no outbound call. If the post-call row fails, withhold the result. | Mock `auditEvent.create` to throw: `internal_error`; `fetch` not called (pre-call) or result withheld (post-call). |
| R-T-03 | The app role edits or deletes audit rows. | Not enforced today (R-1). Fix is a DB grant, separate from this build. | Staging: `UPDATE` and `DELETE` on `AuditEvent` as the app role return permission denied. Fails until R-1 is done. |

## 6. Audit

Every outcome writes exactly one `AuditEvent` row. Fields used:

- `actorId`, `actorEmail`, `actorRole`: from `getCurrentUser()`. For unauthenticated calls, `actorRole = GUEST` and no id.
- `createdAt`: UTC, set by the database default. Shown as UTC.
- `kind`: `"output"` (it retrieves external information). Recorded as a decision: the existing kinds are `input`, `output`, `access`.
- `area`: `"security"`. `action`: one of the rows below.
- `targetType`: `"indicator"` when a valid value was reached, else null. `targetId`: the fingerprint (section 6, below).
- `summary`: from a fixed template, for example `Looked up domain (fingerprint 3fa9c1…)`. No raw value.
- `details`: `{ type, code, verdict counts }` only. No key, URL, raw value or upstream text.
- `ip`: set automatically by `logAuditStrict`.

| action | When | Notes |
|---|---|---|
| `security.lookup.denied` | Permission or MFA check failed. | Actor may be GUEST. |
| `security.lookup.rate_limited` | Actor or global quota exceeded. | Counts toward the quota. |
| `security.lookup.invalid_input` | Schema or pattern rejected. | `details.reason` is one of `type`, `length`, `pattern`, `unknown_field`. No value. |
| `security.lookup.not_configured` | A key is unset. | Counts toward the quota. |
| `security.lookup.succeeded` | Result returned (including `known: false`). | Verdict counts in `details`. |
| `security.lookup.failed` | Provider timeout or error. | `details.code` is `upstream_timeout` or `upstream_error`. |

Fingerprint: `targetId` = first 32 hex characters of HMAC-SHA256 over the normalized value, keyed with `THREAT_INTEL_AUDIT_KEY`. If that key is unset, the action returns `not_configured` before any outbound call, so no lookup runs unaudited. A plain SHA-256 is not used: an IPv4 address has only about 4.3 billion values, so an unkeyed hash can be reversed. **Decision needed:** whether to store the raw indicator instead. Accountability favours it; data minimization favours the fingerprint.

Retention: the existing 730-day `RETENTION_DAYS` applies unchanged.

## 7. Open risks

Marked as unresolved. None of these is closed by this design.

- **R-1 (open, high).** Audit immutability is not enforced. The app role can UPDATE and DELETE `AuditEvent`. Fix needs an ops change: a separate migration role, and `REVOKE UPDATE, DELETE ON "AuditEvent"` for the app role. Not in this build.
- **R-2 (open, medium).** Quota is counted from the audit table, so two concurrent requests can both pass the check. Overshoot is bounded by the number of concurrent requests. Accept, or serialize per actor with an advisory lock.
- **R-3 (open, medium).** The per-IP limiter for denied attempts is in memory and per instance. On multi-instance hosting the effective limit is higher. Needs a shared store (the existing rate-limit file notes this).
- **R-4 (open, decision).** Raw indicator in audit versus fingerprint only (section 6).
- **R-5 (open, legal).** Sending a client's domain or IP to a third-party provider may need a mention in the privacy notice or the written security plan. Check `docs/compliance-notes.md` and `docs/legal-review.md` before the feature goes live. I did not read them for this design.
- **R-6 (open, verify).** The provider's terms for the key's tier may restrict use or set the quota. The per-minute default (4) is a guess based on public free tiers. Confirm against the key in use.
- **R-7 (existing, out of scope).** `ADMIN_EMAILS` promotes users at sign-in. That is an existing role path. It is not changed by this design.
- **R-8 (open, verify).** The API response field names used in section 3 (`last_analysis_stats`, `reputation`, `last_analysis_date`), the `404` meaning "unknown", and the host name were written from knowledge of the VirusTotal v3 API, not from current docs. Verify against the live API with a test key before coding.
- **R-9 (open, verify).** The design relies on Next.js rejecting cross-origin server-action POSTs (Origin check) plus same-site Clerk cookies, in place of a per-session CSRF token. Verify this in the installed Next version, and test a cross-origin POST in the red-team phase.
- **R-10 (open, low).** `requirePermission` and `checkPermission` duplicate the MFA rule. Drift risk. Fix: have `requirePermission` call `checkPermission`. Optional for this build.
- **Approval needed.** Two error codes added beyond the brief: `rate_limited` and `internal_error`.
