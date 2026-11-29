-- AlterEnum
ALTER TYPE "ChatSender" ADD VALUE 'BOT';

-- CreateEnum
CREATE TYPE "ChatMode" AS ENUM ('BOT', 'WAITING', 'STAFF');

-- AlterTable
ALTER TABLE "ChatConversation" ADD COLUMN     "handoffRequestedAt" TIMESTAMP(3),
ADD COLUMN     "joinedAt" TIMESTAMP(3),
ADD COLUMN     "joinedById" TEXT,
ADD COLUMN     "mode" "ChatMode" NOT NULL DEFAULT 'BOT';

-- AlterTable
ALTER TABLE "ChatMessage" ADD COLUMN     "options" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- Chats that already had a staff reply are treated as joined.
UPDATE "ChatConversation" SET "mode" = 'STAFF' WHERE "lastStaffMessageAt" IS NOT NULL;
