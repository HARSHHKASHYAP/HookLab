CREATE TYPE "MilestoneStatus" AS ENUM ('TODO', 'IN_PROGRESS', 'DONE', 'BLOCKED');
CREATE TABLE "Milestone" ("id" TEXT NOT NULL,"projectId" TEXT NOT NULL,"title" TEXT NOT NULL,"description" VARCHAR(1000),"status" "MilestoneStatus" NOT NULL DEFAULT 'TODO',"dueAt" TIMESTAMP(3),"sortOrder" INTEGER NOT NULL DEFAULT 0,"createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,"updatedAt" TIMESTAMP(3) NOT NULL,CONSTRAINT "Milestone_pkey" PRIMARY KEY ("id"));
CREATE INDEX "Milestone_projectId_sortOrder_idx" ON "Milestone"("projectId","sortOrder");
CREATE INDEX "Milestone_status_dueAt_idx" ON "Milestone"("status","dueAt");
ALTER TABLE "Milestone" ADD CONSTRAINT "Milestone_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;
