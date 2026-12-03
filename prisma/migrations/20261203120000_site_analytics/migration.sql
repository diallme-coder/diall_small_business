-- CreateTable
CREATE TABLE "AnalyticsCounter" (
    "day" VARCHAR(10) NOT NULL,
    "name" VARCHAR(60) NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AnalyticsCounter_pkey" PRIMARY KEY ("day","name")
);

-- CreateIndex
CREATE INDEX "AnalyticsCounter_name_day_idx" ON "AnalyticsCounter"("name", "day");
