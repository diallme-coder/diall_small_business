-- AlterTable
ALTER TABLE "User" ADD COLUMN     "lastSessionId" VARCHAR(100);

-- CreateTable
CREATE TABLE "AuditEvent" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actorId" TEXT,
    "actorEmail" VARCHAR(200),
    "actorRole" VARCHAR(10) NOT NULL,
    "kind" VARCHAR(10) NOT NULL,
    "area" VARCHAR(30) NOT NULL,
    "action" VARCHAR(60) NOT NULL,
    "summary" VARCHAR(300) NOT NULL,
    "targetType" VARCHAR(40),
    "targetId" VARCHAR(60),
    "details" JSONB,
    "ip" VARCHAR(64),

    CONSTRAINT "AuditEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AuditEvent_createdAt_idx" ON "AuditEvent"("createdAt");

-- CreateIndex
CREATE INDEX "AuditEvent_actorId_createdAt_idx" ON "AuditEvent"("actorId", "createdAt");

-- CreateIndex
CREATE INDEX "AuditEvent_area_createdAt_idx" ON "AuditEvent"("area", "createdAt");

-- AddForeignKey
ALTER TABLE "AuditEvent" ADD CONSTRAINT "AuditEvent_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Same rule as every other table: no access through Supabase's public Data API.
ALTER TABLE "AuditEvent" ENABLE ROW LEVEL SECURITY;
