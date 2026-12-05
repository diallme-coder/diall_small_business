// Twilio's inbound webhook contract: verify the signature over the exact URL and sorted form
// fields, then translate an opt-out or opt-in reply into the local STOP mirror. Pure and testable;
// the database and route live elsewhere.
import { createHmac, timingSafeEqual } from "node:crypto";
import { normalizePhone } from "./phone";

export type TwilioOptOutAction = "stop" | "start" | "help" | null;

// Twilio's standard English keywords: the opt-out list includes REVOKE and OPTOUT (added in 2025).
const STOP_KEYWORDS = new Set(["STOP", "STOPALL", "UNSUBSCRIBE", "CANCEL", "END", "QUIT", "REVOKE", "OPTOUT"]);
// START and UNSTOP are honored on both long-code and toll-free senders. YES is deliberately not in
// the body fallback: it is long-code-only, so guessing it could clear the local block while Twilio
// still blocks a toll-free number. With Advanced Opt-Out, a long-code YES arrives as OptOutType=START.
const START_KEYWORDS = new Set(["START", "UNSTOP"]);

/**
 * Twilio's HMAC-SHA1 signature: the exact webhook URL, then every form field sorted by name and
 * concatenated as name + value with no delimiters. Base64-encoded.
 */
export function twilioSignature(authToken: string, url: string, params: URLSearchParams): string {
  const pairs = Array.from(params.entries()).sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0));
  const payload = pairs.reduce((text, [name, value]) => text + name + value, url);
  return createHmac("sha1", authToken).update(payload, "utf8").digest("base64");
}

/** Constant-time check of X-Twilio-Signature. A missing or malformed signature is refused. */
export function verifyTwilioSignature(
  authToken: string,
  signature: string | null | undefined,
  url: string,
  params: URLSearchParams,
): boolean {
  if (!authToken || !signature) return false;
  const expected = Buffer.from(twilioSignature(authToken, url, params), "utf8");
  const received = Buffer.from(signature, "utf8");
  return expected.length === received.length && timingSafeEqual(expected, received);
}

/**
 * The action Twilio is reporting. OptOutType is authoritative when Advanced Opt-Out is enabled;
 * otherwise the full body is matched case-insensitively against the standard keywords. Twilio
 * matches the whole body, so "STOP please" and "STOP!" are ordinary messages, not opt-outs.
 */
export function twilioOptOutAction(params: URLSearchParams): TwilioOptOutAction {
  const reported = params.get("OptOutType")?.trim().toUpperCase();
  if (reported === "STOP") return "stop";
  if (reported === "START") return "start";
  if (reported === "HELP") return "help";

  // Twilio matches the whole body, case-insensitively, and does not strip punctuation. Stay just
  // as strict here: a "STOP!" Twilio did not block should not suppress texts, and a "YES!" Twilio
  // did not accept should not clear the local block.
  const body = params.get("Body")?.trim().toUpperCase() ?? "";
  if (STOP_KEYWORDS.has(body)) return "stop";
  if (START_KEYWORDS.has(body)) return "start";
  if (body === "HELP") return "help";
  return null;
}

/** The customer's line, including a WhatsApp address such as "whatsapp:+1718…". */
export function twilioSenderPhone(raw: string | null | undefined): string | null {
  if (!raw) return null;
  return normalizePhone(raw.replace(/^whatsapp:/i, ""));
}

/** The URL Twilio must be configured with: the canonical public origin plus this route. */
export function twilioWebhookUrl(origin: string): string {
  return new URL("/api/twilio/sms", origin).toString();
}
