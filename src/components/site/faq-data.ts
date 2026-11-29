import { BUSINESS } from "@/lib/business";
import { DISCLAIMERS } from "@/lib/disclaimers";
import { anyTaxService, type Business, type ServiceSwitches } from "@/lib/business-profile";
import { hoursSummary } from "./hours";

export type FaqParagraph = { text: string; lang?: "es" };
export type FaqTopic = "taxes" | "shipping" | "payments" | "office";
export type FaqItem = { id: string; topic: FaqTopic; question: string; answer: ReadonlyArray<FaqParagraph>; preview?: boolean };

/** Questions that only make sense while a service is on. Items not listed always show. */
const ITEM_SERVICE: Record<string, (s: ServiceSwitches) => boolean> = {
  book: anyTaxService,
  bring: anyTaxService,
  itin: (s) => s.itin,
  "refund-guarantee": anyTaxService,
  niger: (s) => s.shipping,
  price: (s) => s.shipping,
  tracking: (s) => s.shipping,
  notary: (s) => s.notary,
  money: (s) => s.moneyTransfer,
};

export const FAQ_TOPICS: ReadonlyArray<{ id: FaqTopic; title: string }> = [
  { id: "taxes", title: "Taxes and appointments" },
  { id: "shipping", title: "Shipping and tracking" },
  { id: "payments", title: "Payments and documents" },
  { id: "office", title: "Notary, money transfer and the office" },
];

const p = (text: string): FaqParagraph => ({ text });

const STATIC_FAQ_ITEMS: ReadonlyArray<FaqItem> = [
  {
    id: "book",
    topic: "taxes",
    question: "How do I book a tax appointment?",
    preview: true,
    answer: [p("Use the booking form on this site. Choose Tax Consultation, Tax Filing or Business Tax Services, then pick a date and a preferred time. Our office confirms your appointment with you.")],
  },
  {
    id: "bring",
    topic: "taxes",
    question: "What should I bring to a tax appointment?",
    preview: true,
    answer: [
      p("Bring a photo ID, Social Security cards or ITIN letters for everyone on the return, every W-2 and 1099, last year's return and any IRS or state letters. If you are self-employed, bring income records and expense receipts. For direct deposit, bring a voided check."),
      p("Never type Social Security, ITIN or bank numbers into a form on this website."),
    ],
  },
  {
    id: "itin",
    topic: "taxes",
    question: "Can you help me apply for an ITIN?",
    preview: true,
    answer: [p("Yes. ITIN application and renewal help is part of our tax services."), p(DISCLAIMERS.itin)],
  },
  {
    id: "immigration",
    topic: "taxes",
    question: "Do you help with immigration forms?",
    preview: true,
    answer: [p(DISCLAIMERS.immigration)],
  },
  {
    id: "refund-guarantee",
    topic: "taxes",
    question: "Can you guarantee my refund or when it arrives?",
    preview: true,
    answer: [p(DISCLAIMERS.tax)],
  },
  {
    id: "niger",
    topic: "shipping",
    question: "Where do you ship?",
    preview: true,
    answer: [
      p("We ship between the United States and Niger, in both directions. Drop off your package at our Bronx office for Niger, or at our Niamey office for the United States. The recipient picks it up at our office in the other city."),
      p(DISCLAIMERS.shipping),
    ],
  },
  {
    id: "price",
    topic: "shipping",
    question: "How much does shipping cost?",
    answer: [p("The price is a set amount per pound, with a minimum per package. Each direction has its own rate. Enter the weight on the shipping page to see your price."), p(DISCLAIMERS.shippingEstimate)],
  },
  {
    id: "tracking",
    topic: "shipping",
    question: "How do I track a package?",
    answer: [p("Every package gets its own tracking number that starts with DN. Enter it on the tracking page to see each step, from our office to pickup. If you gave us your email, we can also email you when the status changes.")],
  },
  {
    id: "pay",
    topic: "payments",
    question: "How do I pay and get a receipt?",
    preview: true,
    answer: [p("Sign in and open Invoices in your dashboard. You can pay an invoice online there. Once it is paid, a PDF receipt is available in the same place to download or print.")],
  },
  {
    id: "documents",
    topic: "payments",
    question: "How are my documents protected?",
    preview: true,
    answer: [p(DISCLAIMERS.documents)],
  },
  {
    id: "notary",
    topic: "office",
    question: "Do you offer notary services?",
    answer: [
      p("Yes. Bring a valid, unexpired photo ID. Every signer must be present, and you should not sign until the notary asks you to."),
      p(DISCLAIMERS.notaryEn),
      { text: DISCLAIMERS.notaryEs, lang: "es" },
    ],
  },
  {
    id: "money",
    topic: "office",
    question: "Do you offer money transfers?",
    answer: [p(DISCLAIMERS.money)],
  },
];

/** FAQ items for the services that are on; the hours answer uses the saved business hours. */
export function faqItems(business: Business): ReadonlyArray<FaqItem> {
  return [
    ...STATIC_FAQ_ITEMS.filter((item) => ITEM_SERVICE[item.id]?.(business.services) ?? true),
    {
      id: "hours",
      topic: "office",
      question: "What are your hours and which languages do you speak?",
      answer: [p(`${hoursSummary(business.hours)}.`), p(`We serve clients in ${BUSINESS.languages.join(", ")}.`)],
    },
  ];
}
