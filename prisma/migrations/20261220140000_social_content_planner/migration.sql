CREATE TYPE "ContentStatus" AS ENUM ('DRAFT','IN_REVIEW','APPROVED','SCHEDULED','PUBLISHED','REJECTED');

CREATE TABLE "ContentPost" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "createdByUserId" TEXT NOT NULL,
  "title" VARCHAR(160) NOT NULL,
  "platform" VARCHAR(30) NOT NULL,
  "format" VARCHAR(30) NOT NULL,
  "campaign" VARCHAR(120),
  "caption" VARCHAR(5000) NOT NULL,
  "assetUrl" VARCHAR(2000),
  "scheduledAt" TIMESTAMP(3),
  "publishedAt" TIMESTAMP(3),
  "status" "ContentStatus" NOT NULL DEFAULT 'DRAFT',
  "reviewNote" VARCHAR(1000),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ContentPost_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ContentPost_organizationId_scheduledAt_idx" ON "ContentPost"("organizationId","scheduledAt");
CREATE INDEX "ContentPost_organizationId_status_updatedAt_idx" ON "ContentPost"("organizationId","status","updatedAt");
ALTER TABLE "ContentPost" ADD CONSTRAINT "ContentPost_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ContentPost" ADD CONSTRAINT "ContentPost_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
