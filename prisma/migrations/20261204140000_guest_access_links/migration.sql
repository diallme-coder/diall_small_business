-- A staff-issued bearer link for a customer without a login. The raw token is never stored; the app keeps
-- its SHA-256 hash and shows the link once when it is created.
CREATE TABLE "GuestAccessLink" (
    "id" TEXT NOT NULL,
    "tokenHash" VARCHAR(64) NOT NULL,
    "tokenHint" VARCHAR(12) NOT NULL,
    "customerId" TEXT NOT NULL,
    "createdById" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "lastUsedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GuestAccessLink_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "GuestAccessLink_tokenHash_key" ON "GuestAccessLink"("tokenHash");
CREATE INDEX "GuestAccessLink_customerId_createdAt_idx" ON "GuestAccessLink"("customerId", "createdAt");
CREATE INDEX "GuestAccessLink_expiresAt_idx" ON "GuestAccessLink"("expiresAt");

-- Guest uploads have no signed-in uploader: the link is the actor. Existing documents keep their user.
ALTER TABLE "Document" ALTER COLUMN "uploadedByUserId" DROP NOT NULL;
ALTER TABLE "Document" ADD COLUMN "guestLinkId" TEXT;
CREATE INDEX "Document_guestLinkId_idx" ON "Document"("guestLinkId");

-- Document audit rows can likewise name either a signed-in person or the guest link that acted.
ALTER TABLE "DocumentAccessLog" ALTER COLUMN "actorUserId" DROP NOT NULL;
ALTER TABLE "DocumentAccessLog" ADD COLUMN "guestLinkId" TEXT;
CREATE INDEX "DocumentAccessLog_guestLinkId_idx" ON "DocumentAccessLog"("guestLinkId");

ALTER TABLE "GuestAccessLink" ADD CONSTRAINT "GuestAccessLink_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "GuestAccessLink" ADD CONSTRAINT "GuestAccessLink_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Document" ADD CONSTRAINT "Document_guestLinkId_fkey" FOREIGN KEY ("guestLinkId") REFERENCES "GuestAccessLink"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "DocumentAccessLog" ADD CONSTRAINT "DocumentAccessLog_guestLinkId_fkey" FOREIGN KEY ("guestLinkId") REFERENCES "GuestAccessLink"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- The public schema is exposed through Supabase's Data API; no policy means the server connection only.
ALTER TABLE "GuestAccessLink" ENABLE ROW LEVEL SECURITY;
