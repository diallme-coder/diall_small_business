-- CreateEnum
CREATE TYPE "ImageStatus" AS ENUM ('UPLOADING', 'PENDING', 'APPROVED', 'REJECTED');

-- CreateTable
CREATE TABLE "ImageCategory" (
    "id" TEXT NOT NULL,
    "name" VARCHAR(60) NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ImageCategory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LibraryImage" (
    "id" TEXT NOT NULL,
    "title" VARCHAR(120) NOT NULL,
    "altText" VARCHAR(200) NOT NULL,
    "description" VARCHAR(500),
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "categoryId" TEXT,
    "storageKey" VARCHAR(300) NOT NULL,
    "contentType" VARCHAR(60) NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "status" "ImageStatus" NOT NULL DEFAULT 'UPLOADING',
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "uploadedById" TEXT NOT NULL,
    "reviewedById" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "reviewNote" VARCHAR(500),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LibraryImage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ImageSelection" (
    "userId" TEXT NOT NULL,
    "imageId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ImageSelection_pkey" PRIMARY KEY ("userId","imageId")
);

-- CreateIndex
CREATE UNIQUE INDEX "ImageCategory_name_key" ON "ImageCategory"("name");

-- CreateIndex
CREATE UNIQUE INDEX "LibraryImage_storageKey_key" ON "LibraryImage"("storageKey");

-- CreateIndex
CREATE INDEX "LibraryImage_status_sortOrder_createdAt_idx" ON "LibraryImage"("status", "sortOrder", "createdAt");

-- CreateIndex
CREATE INDEX "LibraryImage_categoryId_idx" ON "LibraryImage"("categoryId");

-- CreateIndex
CREATE INDEX "ImageSelection_imageId_idx" ON "ImageSelection"("imageId");

-- AddForeignKey
ALTER TABLE "LibraryImage" ADD CONSTRAINT "LibraryImage_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "ImageCategory"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LibraryImage" ADD CONSTRAINT "LibraryImage_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LibraryImage" ADD CONSTRAINT "LibraryImage_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ImageSelection" ADD CONSTRAINT "ImageSelection_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ImageSelection" ADD CONSTRAINT "ImageSelection_imageId_fkey" FOREIGN KEY ("imageId") REFERENCES "LibraryImage"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Same rule as every other table: no access through Supabase's public Data API.
ALTER TABLE "ImageCategory" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "LibraryImage" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ImageSelection" ENABLE ROW LEVEL SECURITY;
