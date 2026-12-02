"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { lookupIndicator } from "@/app/actions/security-lookup";
import { Button, Field, Input, Select } from "@/components/ui";
import type { IndicatorType, LookupResult } from "@/lib/security-lookup";

// Must match INDICATOR_SOURCES in src/lib/security-lookup.ts.
const SOURCE_OPTIONS: ReadonlyArray<{ value: string; label: string }> = [
  { value: "security_alert", label: "A security alert or incident" },
  { value: "phishing_report", label: "A reported phishing message or link" },
  { value: "suspicious_file", label: "A suspicious file found by a scan" },
  { value: "threat_research", label: "Threat research" },
];

type Success = Extract<LookupResult, { ok: true }>;
// The failure code is a string here on purpose, so an unknown code from the server still gets the default text.
type Outcome = { ok: true; data: Success } | { ok: false; code: string };
type CopyState = "idle" | "copied" | "failed";

const TYPE_OPTIONS: ReadonlyArray<{ value: IndicatorType; fieldLabel: string; hint: string }> = [
  {
    value: "ip",
    fieldLabel: "IP address",
    hint: "IPv4 address: four numbers from 0 to 255 separated by dots, for example 203.0.113.10. IPv6 is not supported.",
  },
  {
    value: "domain",
    fieldLabel: "Domain name",
    hint: "Domain name without http:// or a path, for example example.com.",
  },
  {
    value: "sha256",
    fieldLabel: "SHA-256 hash",
    hint: "64 letters a to f or digits 0 to 9, for example e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855.",
  },
];

const TYPE_NAME: Record<IndicatorType, string> = { ip: "IP address", domain: "domain", sha256: "file hash" };

// Same shape rules as the server (src/lib/security-lookup.ts). Kept here so this client file does not
// import server code. The server check is the one that counts.
const PATTERNS: Record<IndicatorType, RegExp> = {
  ip: /^(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(?:\.(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/,
  domain: /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/,
  sha256: /^[a-f0-9]{64}$/,
};

const FORMAT_ERRORS: Record<IndicatorType, string> = {
  ip: "Enter an IPv4 address: four numbers from 0 to 255 separated by dots.",
  domain: "Enter a domain name such as example.com, using letters, digits, hyphens and dots only.",
  sha256: "Enter a SHA-256 hash: exactly 64 letters a to f or digits 0 to 9.",
};

// Fixed text only. Nothing from the service, and nothing the user typed, is shown in these messages.
const FAILURE_TEXT: Record<string, string> = {
  forbidden: "You do not have access to this lookup.",
  invalid_input: "Enter a valid IPv4 address, domain name or SHA-256 hash.",
  not_configured: "Threat-intel lookups are not set up on this site.",
  upstream_timeout: "The lookup service did not answer in time. Try again later.",
  upstream_error: "The lookup service could not complete the request. Try again later.",
  rate_limited: "Too many lookups. Wait a few minutes, then try again.",
  internal_error: "The lookup could not be completed safely. Try again later.",
};
const DEFAULT_FAILURE = "The lookup could not be completed. Try again later.";

function normalize(kind: IndicatorType, raw: string): string {
  const trimmed = raw.trim();
  // ASCII-only folding, the same as the server (src/lib/security-lookup.ts), so Unicode is rejected here too.
  return kind === "ip" ? trimmed : trimmed.replace(/[A-Z]/g, (c) => c.toLowerCase());
}

function validate(kind: IndicatorType, raw: string): string | null {
  const value = normalize(kind, raw);
  if (value.length === 0) return "Enter a value to look up.";
  if (value.length > 253 || !PATTERNS[kind].test(value)) return FORMAT_ERRORS[kind];
  return null;
}

/** 2026-12-02T01:05:00.000Z becomes "2026-12-02 01:05:00 UTC". Fixed format, so it reads the same everywhere. */
function formatUtc(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toISOString().replace("T", " ").replace(/\.\d{3}Z$/, " UTC");
}

export function LookupForm() {
  const uid = useId();
  const typeId = `${uid}-type`;
  const valueId = `${uid}-value`;
  const sourceId = `${uid}-source`;
  const confirmId = `${uid}-confirm`;
  const [kind, setKind] = useState<IndicatorType>("ip");
  const [value, setValue] = useState("");
  const [source, setSource] = useState("");
  const [notPersonal, setNotPersonal] = useState(false);
  const [sourceError, setSourceError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [copyState, setCopyState] = useState<CopyState>("idle");
  const [resultToken, setResultToken] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const option = TYPE_OPTIONS.find((o) => o.value === kind) ?? TYPE_OPTIONS[0];

  // Focus moves to the result after each lookup. The token makes it happen even when the result repeats.
  useEffect(() => {
    if (resultToken > 0) resultRef.current?.focus();
  }, [resultToken]);

  function changeKind(next: IndicatorType) {
    setKind(next);
    setFieldError(null);
  }

  function checkOnBlur() {
    setFieldError(validate(kind, value));
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const problem = validate(kind, value);
    const sourceProblem = !source
      ? "Choose where this indicator came from."
      : !notPersonal
        ? "Confirm that this is not customer or personal information."
        : null;
    setFieldError(problem);
    setSourceError(sourceProblem);
    if (problem || sourceProblem) {
      if (problem) inputRef.current?.focus();
      return;
    }
    setPending(true);
    setOutcome(null);
    setCopyState("idle");
    try {
      const response = await lookupIndicator({
        type: kind,
        value: normalize(kind, value),
        source,
        notPersonalData: true,
      });
      setOutcome(response.ok ? { ok: true, data: response } : { ok: false, code: response.code });
    } catch {
      setOutcome({ ok: false, code: "internal_error" });
    } finally {
      setPending(false);
      setResultToken((n) => n + 1);
    }
  }

  async function copyJson(data: Success) {
    try {
      await navigator.clipboard.writeText(JSON.stringify(data, null, 2));
      setCopyState("copied");
    } catch {
      setCopyState("failed");
    }
  }

  return (
    <div className="max-w-3xl">
      <div role="note" className="mb-4 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
        <p className="font-semibold">Only look up security indicators.</p>
        <p className="mt-1">
          Each lookup is sent to VirusTotal, a third-party service. VirusTotal adds the value to its public dataset.
          Do not look up customer names, customer addresses, customer IP addresses, or client documents.
        </p>
      </div>
      <form onSubmit={onSubmit} noValidate className="space-y-5 rounded-2xl border border-line bg-white p-5 shadow-sm">
        <Field id={typeId} label="Indicator type">
          <Select
            id={typeId}
            value={kind}
            onChange={(event) => changeKind(event.target.value as IndicatorType)}
            disabled={pending}
          >
            {TYPE_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.fieldLabel}
              </option>
            ))}
          </Select>
        </Field>

        <Field id={valueId} label={option.fieldLabel} hint={option.hint} error={fieldError ?? undefined} required>
          <Input
            ref={inputRef}
            id={valueId}
            name="value"
            type="text"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            onBlur={checkOnBlur}
            disabled={pending}
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            aria-required="true"
            aria-invalid={fieldError ? "true" : undefined}
            aria-describedby={fieldError ? `${valueId}-error` : `${valueId}-hint`}
          />
        </Field>

        <Field id={sourceId} label="Where did this indicator come from?" error={sourceError ?? undefined} required>
          <Select
            id={sourceId}
            value={source}
            onChange={(event) => {
              setSource(event.target.value);
              setSourceError(null);
            }}
            disabled={pending}
            aria-invalid={sourceError ? "true" : undefined}
            aria-describedby={sourceError ? `${sourceId}-error` : undefined}
          >
            <option value="">Choose a source</option>
            {SOURCE_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>
        </Field>

        <div className="flex items-start gap-3">
          <input
            id={confirmId}
            type="checkbox"
            checked={notPersonal}
            onChange={(event) => {
              setNotPersonal(event.target.checked);
              setSourceError(null);
            }}
            disabled={pending}
            aria-describedby={sourceError ? `${sourceId}-error` : undefined}
            className="mt-1 h-4 w-4 rounded border-line"
          />
          <label htmlFor={confirmId} className="text-sm text-ink">
            I confirm this value is not customer or personal information.
          </label>
        </div>

        <Button type="submit" disabled={pending} aria-busy={pending || undefined}>
          {pending ? "Looking up..." : "Look up"}
        </Button>
      </form>

      <div ref={resultRef} tabIndex={-1} role="status" aria-live="polite" className="mt-6 focus:outline-none">
        {pending && <p className="text-ink-muted">Looking up the indicator. This can take a few seconds.</p>}
        {!pending && outcome?.ok && (
          <ResultSummary data={outcome.data} copyState={copyState} onCopy={() => copyJson(outcome.data)} />
        )}
        {!pending && outcome && !outcome.ok && (
          <p className="rounded-lg border-2 border-red-700 bg-red-50 p-4 text-ink">
            <strong>Lookup not completed.</strong> {FAILURE_TEXT[outcome.code] ?? DEFAULT_FAILURE}
          </p>
        )}
      </div>
    </div>
  );
}

function ResultSummary({ data, copyState, onCopy }: { data: Success; copyState: CopyState; onCopy: () => void }) {
  const { malicious, suspicious, harmless, undetected, timeout } = data.verdict;
  const engines = malicious + suspicious + harmless + undetected + timeout;
  const typeName = TYPE_NAME[data.indicator.type];

  let summary: string;
  if (!data.known) {
    summary = `The provider has no record of this ${typeName}.`;
  } else if (engines === 0) {
    summary = "The provider has a record of this indicator but reported no engine verdicts.";
  } else {
    summary = `Flagged by ${malicious + suspicious} of ${engines} engines (${malicious} malicious, ${suspicious} suspicious).`;
  }

  return (
    <section className="space-y-4 rounded-2xl border border-line bg-white p-5 shadow-sm">
      <h2 className="text-xl font-bold text-ink">Lookup result</h2>
      <p className="font-semibold text-ink">{summary}</p>

      <dl className="grid gap-3 text-sm sm:grid-cols-2">
        <div>
          <dt className="font-semibold text-ink">Indicator</dt>
          <dd className="break-all font-mono text-ink">{data.indicator.value}</dd>
        </div>
        <div>
          <dt className="font-semibold text-ink">Type</dt>
          <dd className="text-ink">{typeName}</dd>
        </div>
        <div>
          <dt className="font-semibold text-ink">Source</dt>
          <dd className="text-ink">{data.source}</dd>
        </div>
        <div>
          <dt className="font-semibold text-ink">Known to the provider</dt>
          <dd className="text-ink">{data.known ? "Yes" : "No"}</dd>
        </div>
        <div>
          <dt className="font-semibold text-ink">Reputation score</dt>
          <dd className="text-ink">{data.reputation ?? "Not reported"}</dd>
        </div>
        <div>
          <dt className="font-semibold text-ink">Last analysis (UTC)</dt>
          <dd className="text-ink">{data.lastAnalysisAt ? formatUtc(data.lastAnalysisAt) : "Not reported"}</dd>
        </div>
        <div>
          <dt className="font-semibold text-ink">Checked (UTC)</dt>
          <dd className="text-ink">
            <time dateTime={data.checkedAt}>{formatUtc(data.checkedAt)}</time>
          </dd>
        </div>
      </dl>

      <table className="w-full max-w-md text-left text-sm">
        <caption className="mb-2 text-left font-semibold text-ink">Engine verdicts</caption>
        <tbody>
          {(
            [
              ["Malicious", malicious],
              ["Suspicious", suspicious],
              ["Harmless", harmless],
              ["Undetected", undetected],
              ["Timeout", timeout],
            ] as const
          ).map(([label, count]) => (
            <tr key={label} className="border-b border-line">
              <th scope="row" className="py-2 pr-4 font-medium text-ink">
                {label}
              </th>
              <td className="py-2 text-ink">{count}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" variant="secondary" size="sm" onClick={onCopy}>
          Copy JSON
        </Button>
        {copyState === "copied" && <span className="text-sm text-ink">Copied the result as JSON.</span>}
        {copyState === "failed" && <span className="text-sm text-ink">Copying is not available in this browser.</span>}
      </div>
    </section>
  );
}
