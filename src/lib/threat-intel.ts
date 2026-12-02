import "server-only";
import { buildProviderRequest, executeProviderRequest, type Indicator, type ProviderOutcome } from "./security-lookup";

/**
 * The only code that calls the threat-intel provider. Host, path and headers come from
 * security-lookup.ts; this file supplies the real fetch and the key that the caller read from the environment.
 * The key is never logged and never returned.
 */
export function lookupWithVirusTotal(indicator: Indicator, apiKey: string): Promise<ProviderOutcome> {
  return executeProviderRequest((url, init) => fetch(url, init), buildProviderRequest(indicator, apiKey));
}
