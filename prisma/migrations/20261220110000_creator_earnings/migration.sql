CREATE TYPE "EarningStatus" AS ENUM ('PENDING', 'APPROVED', 'PAID');
CREATE TABLE "CreatorEarning" (
  "id" TEXT NOT NULL,
  "projectId" TEXT NOT NULL,
  "creatorProfileId" TEXT NOT NULL,
  "grossAmountPaise" INTEGER NOT NULL,
  "platformFeePaise" INTEGER NOT NULL,
  "creatorAmountPaise" INTEGER NOT NULL,
  "status" "EarningStatus" NOT NULL DEFAULT 'PENDING',
  "note" VARCHAR(500),
  "paidAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CreatorEarning_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "CreatorEarning_creatorProfileId_status_createdAt_idx" ON "CreatorEarning"("creatorProfileId", "status", "createdAt");
CREATE INDEX "CreatorEarning_projectId_idx" ON "CreatorEarning"("projectId");
ALTER TABLE "CreatorEarning" ADD CONSTRAINT "CreatorEarning_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CreatorEarning" ADD CONSTRAINT "CreatorEarning_creatorProfileId_fkey" FOREIGN KEY ("creatorProfileId") REFERENCES "CreatorProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
