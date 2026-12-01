import "server-only";
import Stripe from "stripe";
import { env } from "./env";

let client: Stripe | null = null;

/** Online payment is offered only once a Stripe key is configured; until then customers pay at the office. */
export function paymentsEnabled(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY);
}

/** Server-side Stripe client. Uses the API version pinned by the installed stripe package. */
export function stripe(): Stripe {
  if (!client) client = new Stripe(env("stripe").STRIPE_SECRET_KEY);
  return client;
}
