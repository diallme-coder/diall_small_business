-- CreateEnum
CREATE TYPE "ReceiptKind" AS ENUM ('PAYMENT', 'REVERSAL');

-- DropIndex
-- A paid invoice now has two documents: the payment receipt and, after a refund or void, its reversal.
DROP INDEX "Receipt_invoiceId_key";

-- AlterTable
ALTER TABLE "Receipt" ADD COLUMN "kind" "ReceiptKind" NOT NULL DEFAULT 'PAYMENT',
ADD COLUMN "reversesId" TEXT;

-- CreateIndex
CREATE INDEX "Receipt_invoiceId_idx" ON "Receipt"("invoiceId");

-- CreateIndex
CREATE UNIQUE INDEX "Receipt_reversesId_key" ON "Receipt"("reversesId");

-- AddForeignKey
ALTER TABLE "Receipt" ADD CONSTRAINT "Receipt_reversesId_fkey" FOREIGN KEY ("reversesId") REFERENCES "Receipt"("id") ON DELETE SET NULL ON UPDATE CASCADE;
