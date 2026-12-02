// Pure order rules: no database, no Stripe. An order is a bundle of services
// whose price is agreed before any work starts.

export const ORDER_STATUSES = ["REQUESTED", "QUOTED", "CONFIRMED", "COMPLETED", "CANCELLED"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

/** Where each status may move. CANCELLED and COMPLETED end the order. */
const NEXT: Record<OrderStatus, readonly OrderStatus[]> = {
  REQUESTED: ["QUOTED", "CANCELLED"],
  QUOTED: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["COMPLETED", "CANCELLED"],
  COMPLETED: [],
  CANCELLED: [],
};

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return NEXT[from].includes(to);
}

/** Lines can change only before the price is agreed. */
export function canEditLines(status: OrderStatus): boolean {
  return status === "REQUESTED" || status === "QUOTED";
}

/** Customers and staff can cancel any order that has not finished. */
export function canCancel(status: OrderStatus): boolean {
  return canTransition(status, "CANCELLED");
}

export type OrderLine = { quantity: number; unitAmountCents: number | null };

/** A quote needs a price on every line before it can be sent. */
export function allLinesPriced(lines: readonly OrderLine[]): boolean {
  return lines.length > 0 && lines.every((line) => line.unitAmountCents !== null && line.unitAmountCents > 0);
}

/** Total in cents. Lines without a price count as zero, so check allLinesPriced first. */
export function orderTotalCents(lines: readonly OrderLine[]): number {
  return lines.reduce((sum, line) => sum + line.quantity * (line.unitAmountCents ?? 0), 0);
}
