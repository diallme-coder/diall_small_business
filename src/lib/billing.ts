// Pure billing helpers: no database, no Stripe. Safe to import from client components.
import type { LineKind, PaymentMethod } from "@prisma/client";
import { formatBusinessDateTime } from "./business-time";
import { customerDisplayName } from "./customers";
import { PAYMENT_METHOD } from "./status-display";

/** Stripe Checkout refuses charges below $0.50. */
export const STRIPE_MIN_CENTS = 50;

export const LINE_KINDS = ["TAX_SERVICE", "SHIPPING", "NOTARY", "PRINTING", "OTHER"] as const satisfies readonly LineKind[];

/** Label for the per-kind subtotal shown on receipts and in the invoice form. */
export const FEE_LABEL: Record<LineKind, string> = {
  TAX_SERVICE: "Tax Service Fee",
  SHIPPING: "Shipping Fee",
  NOTARY: "Notary Fee",
  PRINTING: "Printing Fee",
  OTHER: "Other Charges",
};

const SERVICE_NAME: Record<LineKind, string> = {
  TAX_SERVICE: "Tax preparation",
  SHIPPING: "Shipping",
  NOTARY: "Notary",
  PRINTING: "Printing",
  OTHER: "Other services",
};

export type PricedLine = { kind: LineKind; quantity: number; unitAmountCents: number };

export type Summary = {
  byKind: Record<LineKind, number>;
  taxServiceCents: number;
  shippingCents: number;
  /** Notary + printing + other. */
  otherCents: number;
  totalCents: number;
  /** e.g. "Tax preparation + Shipping". */
  serviceType: string;
};

export function lineTotalCents(line: Pick<PricedLine, "quantity" | "unitAmountCents">): number {
  return line.quantity * line.unitAmountCents;
}

export function summarize(items: readonly PricedLine[]): Summary {
  const byKind: Record<LineKind, number> = { TAX_SERVICE: 0, SHIPPING: 0, NOTARY: 0, PRINTING: 0, OTHER: 0 };
  for (const item of items) byKind[item.kind] += lineTotalCents(item);

  const present = LINE_KINDS.filter((kind) => items.some((item) => item.kind === kind));
  return {
    byKind,
    taxServiceCents: byKind.TAX_SERVICE,
    shippingCents: byKind.SHIPPING,
    otherCents: byKind.NOTARY + byKind.PRINTING + byKind.OTHER,
    totalCents: LINE_KINDS.reduce((sum, kind) => sum + byKind[kind], 0),
    serviceType: present.length ? present.map((kind) => SERVICE_NAME[kind]).join(" + ") : "Services",
  };
}

// ─── Card and payment labels ───────────────────────────────────────────────

const CARD_BRAND: Record<string, string> = {
  visa: "Visa",
  mastercard: "Mastercard",
  amex: "American Express",
  discover: "Discover",
  diners: "Diners Club",
  jcb: "JCB",
  unionpay: "UnionPay",
};

/** The only card data we keep: brand and last four digits, e.g. "Visa ending 4242". */
export function formatCardSummary(brand: string, last4: string): string {
  const name = CARD_BRAND[brand] ?? "Card";
  return /^\d{4}$/.test(last4) ? `${name} ending ${last4}` : name;
}

export function paymentLabel(method: PaymentMethod, cardSummary: string | null): string {
  if (method !== "STRIPE") return PAYMENT_METHOD[method].label;
  return cardSummary ? `${PAYMENT_METHOD.STRIPE.label} - ${cardSummary}` : `${PAYMENT_METHOD.STRIPE.label} payment`;
}

// ─── Receipt data ──────────────────────────────────────────────────────────

export type ReceiptLine = PricedLine & { description: string; totalCents: number };

export type ReceiptData = {
  title: "Receipt" | "Invoice";
  /** Receipt number once paid, otherwise the invoice number. */
  number: string;
  invoiceNumber: string;
  issuedAt: Date;
  customerName: string;
  currency: string;
  lines: ReceiptLine[];
  summary: Summary;
  /** Null while the invoice is unpaid. */
  paymentLabel: string | null;
};

export type InvoiceForReceipt = {
  number: string;
  currency: string;
  createdAt: Date;
  customer: { firstName: string; lastName: string };
  items: ReadonlyArray<PricedLine & { description: string }>;
  receipt: { number: string; issuedAt: Date; paymentMethod: PaymentMethod; cardSummary: string | null } | null;
};

export function buildReceiptData(invoice: InvoiceForReceipt): ReceiptData {
  const lines = invoice.items.map((item) => ({
    kind: item.kind,
    description: item.description,
    quantity: item.quantity,
    unitAmountCents: item.unitAmountCents,
    totalCents: lineTotalCents(item),
  }));
  const { receipt } = invoice;
  return {
    title: receipt ? "Receipt" : "Invoice",
    number: receipt?.number ?? invoice.number,
    invoiceNumber: invoice.number,
    issuedAt: receipt?.issuedAt ?? invoice.createdAt,
    customerName: customerDisplayName(invoice.customer),
    currency: invoice.currency,
    lines,
    summary: summarize(lines),
    paymentLabel: receipt ? paymentLabel(receipt.paymentMethod, receipt.cardSummary) : null,
  };
}

/**
 * Label/value rows shared by the print view and the PDF. An unpaid invoice shows "Invoice Number" only;
 * a receipt shows its own number and the invoice it settled.
 */
export function detailRows(data: ReceiptData): Array<[label: string, value: string]> {
  const isReceipt = data.title === "Receipt";
  return [
    [isReceipt ? "Receipt Number" : "Invoice Number", data.number],
    ...(isReceipt ? [["Invoice Number", data.invoiceNumber] as [string, string]] : []),
    ["Date", `${formatBusinessDateTime(data.issuedAt)} (New York time)`],
    ["Customer Name", data.customerName],
    ["Service Type", data.summary.serviceType],
    ["Payment Method", data.paymentLabel ?? "Unpaid"],
  ];
}
