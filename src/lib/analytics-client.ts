// The browser half of counting: one small request per page or funnel step, to our own /api/analytics.
// Only the name is sent, and a failure is swallowed: tracking never blocks a form.
import type { EventName } from "./analytics";

const ENDPOINT = "/api/analytics";

/** Records one funnel step or button tap from an event handler. */
export function trackEvent(name: EventName): void {
  send(name);
}

/** Records a pageview for a name from pageviewName(). */
export function trackPageview(name: string): void {
  send(name);
}

function send(name: string): void {
  try {
    const body = JSON.stringify({ name });
    if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
      navigator.sendBeacon(ENDPOINT, new Blob([body], { type: "application/json" }));
      return;
    }
    void fetch(ENDPOINT, { method: "POST", headers: { "content-type": "application/json" }, body, keepalive: true }).catch(() => undefined);
  } catch {
    // A blocked or failing request costs nothing but the count.
  }
}
