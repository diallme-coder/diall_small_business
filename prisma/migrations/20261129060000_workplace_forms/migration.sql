-- CreateTable
CREATE TABLE "FormTemplate" (
    "id" TEXT NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "description" VARCHAR(500),
    "storageKey" VARCHAR(300) NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "pageCount" INTEGER NOT NULL DEFAULT 1,
    "fields" JSONB NOT NULL,
    "status" VARCHAR(12) NOT NULL DEFAULT 'UPLOADING',
    "archived" BOOLEAN NOT NULL DEFAULT false,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FormTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FilledForm" (
    "id" TEXT NOT NULL,
    "templateId" TEXT NOT NULL,
    "customerId" TEXT,
    "title" VARCHAR(160) NOT NULL,
    "values" JSONB NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "storageKey" VARCHAR(300) NOT NULL,
    "createdById" TEXT NOT NULL,
    "updatedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FilledForm_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FilledFormVersion" (
    "id" TEXT NOT NULL,
    "filledFormId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "storageKey" VARCHAR(300) NOT NULL,
    "values" JSONB NOT NULL,
    "savedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FilledFormVersion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "FormTemplate_storageKey_key" ON "FormTemplate"("storageKey");

-- CreateIndex
CREATE INDEX "FormTemplate_status_archived_name_idx" ON "FormTemplate"("status", "archived", "name");

-- CreateIndex
CREATE INDEX "FilledForm_updatedAt_idx" ON "FilledForm"("updatedAt");

-- CreateIndex
CREATE INDEX "FilledForm_customerId_updatedAt_idx" ON "FilledForm"("customerId", "updatedAt");

-- CreateIndex
CREATE INDEX "FilledForm_templateId_idx" ON "FilledForm"("templateId");

-- CreateIndex
CREATE UNIQUE INDEX "FilledFormVersion_storageKey_key" ON "FilledFormVersion"("storageKey");

-- CreateIndex
CREATE UNIQUE INDEX "FilledFormVersion_filledFormId_version_key" ON "FilledFormVersion"("filledFormId", "version");

-- AddForeignKey
ALTER TABLE "FilledForm" ADD CONSTRAINT "FilledForm_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "FormTemplate"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FilledForm" ADD CONSTRAINT "FilledForm_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FilledFormVersion" ADD CONSTRAINT "FilledFormVersion_filledFormId_fkey" FOREIGN KEY ("filledFormId") REFERENCES "FilledForm"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Same rule as every other table: no access through Supabase's public Data API.
ALTER TABLE "FormTemplate" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "FilledForm" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "FilledFormVersion" ENABLE ROW LEVEL SECURITY;
