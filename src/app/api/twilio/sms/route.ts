import { logActivity } from "@/lib/activity";
import { addPhoneOptOut, removePhoneOptOut } from "@/lib/phone-opt-outs";
import { siteUrl } from "@/lib/site-url";
import { twilioOptOutAction, twilioSenderPhone, twilioWebhookUrl, verifyTwilioSignature } from "@/lib/twilio-webhook";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const EMPTY_TWIML = "<Response></Response>";

/** Twilio expects TwiML; an empty Response means "do not reply". Advanced Opt-Out already confirms. */
function emptyTwiml(): Response {
  return new Response(EMPTY_TWIML, {
    headers: { "Content-Type": "text/xml; charset=utf-8", "Cache-Control": "no-store" },
  });
}

/**
 * Twilio's inbound message webhook for appointment texts. A validly signed STOP adds the sender to
 * the local opt-out list; a START removes it. Twilio has already replied to the customer when
 * Advanced Opt-Out is enabled, so this endpoint stays silent. Signature verification is the guard:
 * the route is public in middleware, and tests prove this call is present.
 */
export async function POST(request: Request) {
  const authToken = process.env.TWILIO_AUTH_TOKEN?.trim();
  if (!authToken) return new Response(null, { status: 503 });

  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/x-www-form-urlencoded")) {
    return new Response(null, { status: 415 });
  }

  const params = new URLSearchParams(await request.text());
  const signature = request.headers.get("x-twilio-signature");
  if (!verifyTwilioSignature(authToken, signature, twilioWebhookUrl(siteUrl()), params)) {
    return new Response(null, { status: 403 });
  }

  const action = twilioOptOutAction(params);
  if (action !== "stop" && action !== "start") return emptyTwiml();

  const phone = twilioSenderPhone(params.get("From"));
  if (!phone) {
    console.error("Twilio webhook: could not read the sender number.");
    return emptyTwiml();
  }

  // STOP and START are idempotent, so a Twilio retry logs only when the list actually changes. A
  // retry that arrives after the opposite event can still overwrite the newer state; Twilio normally
  // delivers in order, and the next customer reply corrects the mirror.
  let changed: boolean;
  try {
    changed = action === "stop" ? await addPhoneOptOut(phone) : await removePhoneOptOut(phone);
  } catch {
    // A 5xx asks Twilio to retry, so a database hiccup does not leave the mirror out of sync.
    // Do not log the error text: a Prisma message can include the phone number in its query.
    console.error("Twilio webhook: could not update the appointment-text opt-out list.");
    return new Response(null, { status: 500 });
  }

  if (changed) {
    await logActivity({
      actor: "system",
      kind: "input",
      area: "appointments",
      action: action === "stop" ? "appointment.text_opt_out_received" : "appointment.text_opt_in_received",
      summary:
        action === "stop"
          ? `A number ending ${phone.slice(-4)} sent an opt-out reply; appointment texts are suppressed`
          : `A number ending ${phone.slice(-4)} sent an opt-in reply; the local appointment-text block was removed`,
    });
  }

  return emptyTwiml();
}
