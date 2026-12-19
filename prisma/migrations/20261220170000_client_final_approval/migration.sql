CREATE TYPE "ClientApprovalStatus" AS ENUM ('PENDING', 'APPROVED', 'CHANGES_REQUESTED');
ALTER TABLE "Project"
  ADD COLUMN "clientApprovalStatus" "ClientApprovalStatus" NOT NULL DEFAULT 'PENDING',
  ADD COLUMN "clientReviewNote" VARCHAR(1000),
  ADD COLUMN "clientApprovedAt" TIMESTAMP(3);
