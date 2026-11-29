-- Shipping is now only the store's own US ⇄ Niger service; outside carriers are gone.
-- Written for a database with no shipments yet (true when this was added). It stops instead of
-- guessing if any exist: move those by hand first.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM "Shipment") THEN
    RAISE EXCEPTION 'Shipment table is not empty; convert existing shipments by hand before this migration.';
  END IF;
END $$;

-- CreateEnum
CREATE TYPE "ShipmentDirection" AS ENUM ('US_TO_NIGER', 'NIGER_TO_US');

-- New status list
ALTER TABLE "Shipment" ALTER COLUMN "status" DROP DEFAULT;
ALTER TYPE "ShipmentStatus" RENAME TO "ShipmentStatus_old";
CREATE TYPE "ShipmentStatus" AS ENUM ('RECEIVED', 'IN_TRANSIT', 'ARRIVED', 'READY_FOR_PICKUP', 'DELIVERED', 'EXCEPTION', 'CANCELLED');
ALTER TABLE "Shipment" ALTER COLUMN "status" TYPE "ShipmentStatus" USING ('RECEIVED'::"ShipmentStatus");
ALTER TABLE "Shipment" ALTER COLUMN "status" SET DEFAULT 'RECEIVED';
DROP TYPE "ShipmentStatus_old";

-- Shipment: carrier fields out, sender/recipient/route fields in
ALTER TABLE "Shipment"
  DROP COLUMN "carrier",
  DROP COLUMN "serviceLevel",
  DROP COLUMN "destRegion",
  DROP COLUMN "destPostalCode",
  DROP COLUMN "destCountry",
  ADD COLUMN "direction" "ShipmentDirection" NOT NULL,
  ADD COLUMN "senderName" VARCHAR(100) NOT NULL,
  ADD COLUMN "senderPhone" VARCHAR(30) NOT NULL,
  ADD COLUMN "senderEmail" VARCHAR(200),
  ADD COLUMN "recipientPhone" VARCHAR(30) NOT NULL,
  ADD COLUMN "contents" VARCHAR(300),
  ALTER COLUMN "trackingNumber" SET NOT NULL,
  ALTER COLUMN "trackingNumber" SET DATA TYPE VARCHAR(20);

-- DropEnum
DROP TYPE "Carrier";

-- QuoteRequest: US ⇄ Niger quotes by weight
ALTER TABLE "QuoteRequest"
  DROP COLUMN "fromZip",
  DROP COLUMN "destCountry",
  DROP COLUMN "destPostalCode",
  DROP COLUMN "lengthIn",
  DROP COLUMN "widthIn",
  DROP COLUMN "heightIn",
  DROP COLUMN "carrierPref",
  DROP COLUMN "quotedCarrier",
  ADD COLUMN "direction" "ShipmentDirection" NOT NULL DEFAULT 'US_TO_NIGER',
  ADD COLUMN "contents" VARCHAR(300);

-- CreateTable
CREATE TABLE "ShipmentEvent" (
    "id" TEXT NOT NULL,
    "shipmentId" TEXT NOT NULL,
    "status" "ShipmentStatus" NOT NULL,
    "location" VARCHAR(100) NOT NULL,
    "note" VARCHAR(500),
    "createdById" TEXT NOT NULL,
    "emailedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ShipmentEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ShipmentEvent_shipmentId_createdAt_idx" ON "ShipmentEvent"("shipmentId", "createdAt");

-- AddForeignKey
ALTER TABLE "ShipmentEvent" ADD CONSTRAINT "ShipmentEvent_shipmentId_fkey" FOREIGN KEY ("shipmentId") REFERENCES "Shipment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Same rule as every other table: no access through Supabase's public Data API.
ALTER TABLE "ShipmentEvent" ENABLE ROW LEVEL SECURITY;
