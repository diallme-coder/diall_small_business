import { BUSINESS } from "@/lib/business";
import { DISCLAIMERS } from "@/lib/disclaimers";
import type { Business } from "@/lib/business-profile";
import { hoursSummary } from "./hours";

export type FaqParagraph = { text: string; lang?: "es" };
export type FaqTopic = "taxes" | "shipping" | "payments" | "office";
export type FaqItem = { id: string; topic: FaqTopic; question: string; answer: ReadonlyArray<FaqParagraph>; preview?: boolean };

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
    id: "quotes",
    topic: "shipping",
    question: "How do shipping quotes work?",
    preview: true,
    answer: [p("Use the shipping calculator for an instant estimate, or send a quote request and our office will answer it."), p(DISCLAIMERS.shippingEstimate)],
  },
  {
    id: "carriers",
    topic: "shipping",
    question: "Which carriers do you ship with?",
    answer: [p("FedEx, UPS, USPS and DHL, for domestic and international packages."), p(DISCLAIMERS.carrier)],
  },
  {
    id: "tracking",
    topic: "shipping",
    question: "How do I track a package?",
    answer: [p("Enter your tracking number on the tracking page. Where we can, we recognize the carrier from the number and send you to that carrier's own tracking page, which shows the latest status. You can also pick the carrier yourself.")],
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

/** All FAQ items; the hours answer uses the saved business hours. */
export function faqItems(business: Business): ReadonlyArray<FaqItem> {
  return [
    ...STATIC_FAQ_ITEMS,
    {
      id: "hours",
      topic: "office",
      question: "What are your hours and which languages do you speak?",
      answer: [p(`${hoursSummary(business.hours)}.`), p(`We serve clients in ${BUSINESS.languages.join(", ")}.`)],
    },
  ];
}
