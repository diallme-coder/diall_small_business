-- Sales tax on invoices. Invoices that already exist had no tax: their lines were the whole total, so the
-- new subtotal starts as the old total and the rate and tax start at zero. Totals and paid receipts do not
-- move, and the receipt document shows no tax rows when the rate is zero.
ALTER TABLE "Invoice" ADD COLUMN "subtotalCents" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Invoice" ADD COLUMN "taxRatePpm" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Invoice" ADD COLUMN "taxCents" INTEGER NOT NULL DEFAULT 0;

UPDATE "Invoice" SET "subtotalCents" = "totalCents";

-- The defaults existed only to fill in the rows above. Every new invoice states its four amounts, so the
-- application cannot leave the breakdown unset.
ALTER TABLE "Invoice" ALTER COLUMN "subtotalCents" DROP DEFAULT;
ALTER TABLE "Invoice" ALTER COLUMN "taxRatePpm" DROP DEFAULT;
ALTER TABLE "Invoice" ALTER COLUMN "taxCents" DROP DEFAULT;
