"use server";

import { checkPermission } from "@/lib/auth";
import { recordHitAndCheckLimit } from "@/lib/rate-limit";
import { logAuditStrict, type ActivityEntry } from "@/lib/activity";
import { lookupWithVirusTotal } from "@/lib/threat-intel";
import { runSecurityLookup, type AuditRecord, type LookupResult } from "@/lib/security-lookup";

/** Empty or unset environment values count as not configured. */
function setting(name: string): string | null {
  const value = process.env[name]?.trim();
  return value ? value : null;
}

/**
 * The only server entry point for the lookup. It takes no key, URL, host or actor id: any extra field is
 * rejected. The order of checks is in runSecurityLookup (src/lib/security-lookup.ts). Returns a typed
 * result and never throws.
 */
export async function lookupIndicator(input: unknown): Promise<LookupResult> {
  return runSecurityLookup(
    {
      checkPermission: () => checkPermission("security.lookup"),
      readConfig: () => ({ apiKey: setting("THREAT_INTEL_API_KEY"), auditKey: setting("THREAT_INTEL_AUDIT_KEY") }),
      provider: (indicator, apiKey) => lookupWithVirusTotal(indicator, apiKey),
      audit: (record) => logAuditStrict(toActivityEntry(record)),
      now: () => new Date(),
      // 20 denied attempts per IP per 10 minutes. Per-instance limiter, so a best-effort bound.
      denialLimited: () => recordHitAndCheckLimit("security-lookup-denied", 20, 10 * 60 * 1000),
    },
    input,
  );
}

function toActivityEntry(record: AuditRecord): ActivityEntry {
  return {
    actor: record.actor ?? { guestEmail: null },
    kind: "output",
    area: "security",
    action: record.action,
    summary: record.summary,
    target: record.targetId ? { type: "indicator", id: record.targetId } : undefined,
    details: record.details,
  };
}
