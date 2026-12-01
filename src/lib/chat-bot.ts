// The chat assistant: fixed, reviewed answers built from the saved business details. It never gives
// tax or legal advice and never invents facts; anything else goes to a person. Pure and client-safe,
// so it is unit tested and the widget can show the same button labels.
import { anyTaxService, PRICE_FIELDS, type Business, type ServiceKey } from "./business-profile";
import { formatCents, formatDollars } from "./money";
import { DIRECTION_LABEL, DIRECTIONS, normalizeTrackingNumber, rateSummary } from "./niger-shipping";

export type BotTopic = "hours" | "book" | "bring" | "prices" | "shipping" | "track" | "documents" | "itin" | "notary" | "money" | "human";
export type ChatModeName = "BOT" | "WAITING" | "STAFF";

type TopicInfo = { label: string; needs?: ServiceKey | "tax"; keywords: ReadonlyArray<string> };

// Keywords in English, Spanish and French, matched as whole words or phrases, lower case, no accents.
export const BOT_TOPICS: Record<BotTopic, TopicInfo> = {
  human: {
    label: "Talk to a person",
    keywords: ["person", "human", "agent", "someone", "staff", "real person", "representative", "talk to", "speak to", "call me", "persona", "humano", "agente", "personne", "humain", "conseiller", "parler a"],
  },
  hours: { label: "Hours & address", keywords: ["hour", "hours", "open", "close", "closed", "address", "where", "location", "directions", "horario", "abierto", "direccion", "heure", "heures", "ouvert", "adresse", "ou etes"] },
  book: { label: "Book an appointment", needs: "tax", keywords: ["appointment", "book", "booking", "schedule", "reserve", "cita", "reservar", "rendez-vous", "rendez vous", "rdv"] },
  bring: { label: "What to bring", needs: "tax", keywords: ["bring", "need to bring", "documents needed", "what do i need", "checklist", "w-2", "w2", "1099", "traer", "apporter", "documents necessaires"] },
  prices: { label: "Tax prices", needs: "tax", keywords: ["price", "prices", "cost", "how much", "fee", "fees", "charge", "precio", "cuanto", "costo", "prix", "combien", "tarif", "tarifs"] },
  shipping: { label: "Shipping to Niger", needs: "shipping", keywords: ["ship", "shipping", "send a package", "package", "parcel", "niger", "niamey", "envio", "enviar", "paquete", "colis", "envoyer", "expedier", "expedition"] },
  track: { label: "Track a package", needs: "shipping", keywords: ["track", "tracking", "where is my package", "status of my package", "rastrear", "seguimiento", "suivre", "suivi"] },
  documents: { label: "Send documents", keywords: ["upload", "send documents", "send my documents", "document", "documents", "file", "files", "subir", "documentos", "envoyer documents", "televerser"] },
  itin: { label: "ITIN help", needs: "itin", keywords: ["itin", "w-7", "w7", "taxpayer identification"] },
  notary: { label: "Notary", needs: "notary", keywords: ["notary", "notarize", "notarized", "notario", "notaire", "notarial"] },
  money: { label: "Money transfer", needs: "moneyTransfer", keywords: ["money transfer", "send money", "wire", "remittance", "transfer money", "enviar dinero", "envoyer de l'argent", "transfert"] },
};

const MENU_ORDER: ReadonlyArray<BotTopic> = ["hours", "book", "prices", "shipping", "track", "bring", "documents", "itin", "notary", "money", "human"];

export type BotContext = {
  business: Pick<Business, "name" | "phone" | "fullAddress" | "hours" | "prices" | "services" | "shippingRates">;
  /** Formatted opening hours, e.g. "Mon–Sat 9 AM–7 PM". */
  hoursText: string;
  officeOpen: boolean;
  mode: ChatModeName;
  /** The result of looking up a tracking number the user typed, when there was one. */
  shipment?: { trackingNumber: string; statusLabel: string; location: string; destCity: string } | null;
};

/** `understood` is false when the assistant fell back to its menu. */
export type BotReply = { body: string; options: BotTopic[]; requestHandoff: boolean; understood: boolean };

function available(topic: BotTopic, services: BotContext["business"]["services"]): boolean {
  const needs = BOT_TOPICS[topic].needs;
  if (!needs) return true;
  return needs === "tax" ? anyTaxService(services) : services[needs];
}

/** The menu of quick-reply buttons for the services that are switched on. */
export function menuFor(ctx: BotContext, exclude: BotTopic[] = []): BotTopic[] {
  return MENU_ORDER.filter((t) => available(t, ctx.business.services) && !exclude.includes(t) && !(t === "human" && ctx.mode === "WAITING"));
}

function simplify(text: string): string {
  return ` ${text.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9'\- ]+/g, " ").replace(/\s+/g, " ")} `;
}

/** The topic a free-text message is about, or null. Asking for a person wins over everything else. */
export function matchTopic(text: string, services?: BotContext["business"]["services"]): BotTopic | null {
  const t = simplify(text);
  let best: { topic: BotTopic; score: number } | null = null;
  for (const topic of MENU_ORDER) {
    if (services && !available(topic, services)) continue;
    const score = BOT_TOPICS[topic].keywords.reduce((n, k) => (t.includes(` ${k} `) ? n + k.split(" ").length : n), 0);
    if (score > 0 && topic === "human") return "human";
    if (score > (best?.score ?? 0)) best = { topic, score };
  }
  return best?.topic ?? null;
}

/** A DN tracking number in the message ("dn7k4m-9qx2"), normalized, or null. */
export function findTrackingNumber(text: string): string | null {
  const match = text.match(/\bdn[\s-]?[23456789a-hjkmnp-z]{4}[\s-]?[23456789a-hjkmnp-z]{4}\b/i);
  return match ? normalizeTrackingNumber(match[0]) : null;
}

const SAFETY = "Please never type Social Security, ITIN, card or bank numbers in the chat.";

function answer(topic: BotTopic, ctx: BotContext): string {
  const b = ctx.business;
  switch (topic) {
    case "hours":
      return `We're at ${b.fullAddress}. Hours: ${ctx.hoursText}. Phone: ${b.phone}. ${ctx.officeOpen ? "We're open right now." : "We're closed right now."}`;
    case "book":
      return "You can book a tax appointment online in about a minute: open the Book page (/book), choose the service, a day and a time, and we'll confirm it with you.";
    case "bring":
      return "For a tax appointment, bring a photo ID, Social Security cards or ITIN letters for everyone on the return, all W-2s and 1099s, last year's return and any IRS or state letters. Self-employed? Bring income records and expense receipts. For direct deposit, a voided check.";
    case "prices": {
      const lines = PRICE_FIELDS.filter((f) => {
        const service = { individual: "individualTax", business: "businessTax", itin: "itin", bookkeeping: "bookkeeping" } as const;
        return b.services[service[f.group]];
      }).map((f) => `${f.label}: from ${formatDollars((b.prices[f.group] as Record<string, number>)[f.key] ?? 0)}`);
      return `Starting prices: ${lines.join("; ")}. Your final price depends on your situation, and we always confirm it before we begin. Full list: /pricing.`;
    }
    case "shipping": {
      const rates = DIRECTIONS.map((d) => {
        const r = rateSummary(d, b.shippingRates);
        return `${DIRECTION_LABEL[d]}: ${formatCents(r.perLbCents)} per lb, minimum ${formatCents(r.minimumCents)}`;
      });
      return `We ship between our Bronx office and our Niamey office, both ways. ${rates.join(". ")}. Enter the weight on the shipping page (/quote) to see your price.`;
    }
    case "track":
      return "Type your tracking number here (it starts with DN, for example DN7K4M9QX2) and I'll look it up, or use the Track page (/track).";
    case "documents":
      return `You can upload tax documents securely from My account → Documents (/dashboard/documents). In this chat, a team member can turn on file sending for you if needed. ${SAFETY}`;
    case "itin":
      return "Yes, we help with ITIN applications and renewals (IRS Form W-7), usually filed with your federal tax return. The IRS charges no fee for an ITIN; our fee is for our help. Book an ITIN appointment on the Book page (/book).";
    case "notary":
      return "We notarize signatures in person. Bring a valid, unexpired photo ID, and every signer must be present. New York State sets the maximum fee.";
    case "money":
      return "We send money transfers as the agent of a licensed money transmitter. Bring a photo ID and the receiver's full details; you see the fee and exchange rate before you pay.";
    case "human":
      return "";
  }
}

function handoffText(ctx: BotContext): string {
  return ctx.officeOpen
    ? "I've asked a team member to join this chat. It's usually a few minutes. While you wait, I can still help with the topics below."
    : `I've asked our team to join. We're closed right now (hours: ${ctx.hoursText}), so a team member will reply here when we open. You can close this window; you'll see the reply next time.`;
}

/** The first message of a new chat. */
export function botGreeting(ctx: BotContext): BotReply {
  return {
    body: `Hi! I'm the ${ctx.business.name} assistant. I can answer common questions right away, or bring in a member of our team. What can I help with?`,
    options: menuFor(ctx),
    requestHandoff: false,
    understood: true,
  };
}

/** The assistant's reply to a typed message or a tapped button. Returns null once a staff member has joined. */
export function botReply(input: { text?: string; option?: BotTopic }, ctx: BotContext): BotReply | null {
  if (ctx.mode === "STAFF") return null;

  if (ctx.shipment !== undefined && input.text && findTrackingNumber(input.text)) {
    const s = ctx.shipment;
    const body = s
      ? `Package ${s.trackingNumber} (to ${s.destCity}): ${s.statusLabel}, ${s.location}. Full history on the Track page (/track?number=${s.trackingNumber}).`
      : "I couldn't find a package with that number. Please check it on your receipt; it starts with DN and has 8 more letters and numbers.";
    return { body, options: menuFor(ctx, ["track"]), requestHandoff: false, understood: true };
  }

  const topic = input.option ?? (input.text ? matchTopic(input.text, ctx.business.services) : null);
  if (topic === "human") {
    if (ctx.mode === "WAITING") {
      return { body: "Our team already knows you'd like to talk to someone, and a member will join here soon. I'm still here if you have a quick question.", options: menuFor(ctx), requestHandoff: false, understood: true };
    }
    return { body: handoffText(ctx), options: menuFor({ ...ctx, mode: "WAITING" }), requestHandoff: true, understood: true };
  }
  if (topic && available(topic, ctx.business.services)) {
    return { body: answer(topic, ctx), options: menuFor(ctx, [topic]), requestHandoff: false, understood: true };
  }
  return {
    body:
      ctx.mode === "WAITING"
        ? "Thanks, I've added that to your chat so our team sees it when they join. Anything else I can answer meanwhile?"
        : "I'm not sure I can answer that one. Choose a topic below, or tap “Talk to a person” and a team member will join.",
    options: menuFor(ctx),
    requestHandoff: false,
    understood: false,
  };
}

export function topicLabel(topic: string): string | null {
  return Object.prototype.hasOwnProperty.call(BOT_TOPICS, topic) ? BOT_TOPICS[topic as BotTopic].label : null;
}

export function isBotTopic(value: string): value is BotTopic {
  return Object.prototype.hasOwnProperty.call(BOT_TOPICS, value);
}
