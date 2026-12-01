-- CreateEnum
CREATE TYPE "UserStatus" AS ENUM ('ACTIVE', 'INACTIVE');

-- AlterTable
ALTER TABLE "User" ADD COLUMN "status" "UserStatus" NOT NULL DEFAULT 'ACTIVE',
ADD COLUMN "logoutAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "SignInRecord" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "clerkSessionId" VARCHAR(100) NOT NULL,
    "ip" VARCHAR(64) NOT NULL,
    "country" VARCHAR(2),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SignInRecord_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "User_logoutAt_idx" ON "User"("logoutAt");
CREATE INDEX "SignInRecord_userId_createdAt_idx" ON "SignInRecord"("userId", "createdAt");
CREATE INDEX "SignInRecord_createdAt_idx" ON "SignInRecord"("createdAt");

-- AddForeignKey
ALTER TABLE "SignInRecord" ADD CONSTRAINT "SignInRecord_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
