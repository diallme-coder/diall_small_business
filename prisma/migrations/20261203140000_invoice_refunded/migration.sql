-- AlterEnum
-- A paid invoice that was refunded keeps its receipts and moves to REFUNDED.
ALTER TYPE "InvoiceStatus" ADD VALUE 'REFUNDED';
