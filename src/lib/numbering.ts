import "server-only";
import type { Prisma } from "@prisma/client";
import { businessYear } from "./business-time";
import { formatDocumentNumber } from "./numbering-format";

type Tx = Prisma.TransactionClient;

/**
 * Next human-readable number, e.g. INV-2026-000042, RCT-2026-000007 or RFD-2026-000003.
 * The year is the New York calendar year, so numbers roll over at local midnight on New Year's.
 * Must run inside a transaction so the counter increment and the record insert commit together.
 */
export async function nextNumber(tx: Tx, prefix: "INV" | "RCT" | "RFD", now = new Date()): Promise<string> {
  const year = businessYear(now);
  const name = `${prefix}-${year}`;
  const counter = await tx.counter.upsert({
    where: { name },
    create: { name, value: 1 },
    update: { value: { increment: 1 } },
  });
  return formatDocumentNumber(prefix, year, counter.value);
}
