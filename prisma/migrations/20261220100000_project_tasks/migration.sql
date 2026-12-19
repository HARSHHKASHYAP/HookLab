CREATE TABLE "Task" (
  "id" TEXT NOT NULL,
  "projectId" TEXT NOT NULL,
  "assignedCreatorId" TEXT,
  "title" TEXT NOT NULL,
  "description" VARCHAR(1000),
  "status" "MilestoneStatus" NOT NULL DEFAULT 'TODO',
  "dueAt" TIMESTAMP(3),
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Task_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "Task_projectId_sortOrder_idx" ON "Task"("projectId", "sortOrder");
CREATE INDEX "Task_assignedCreatorId_status_idx" ON "Task"("assignedCreatorId", "status");
ALTER TABLE "Task" ADD CONSTRAINT "Task_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Task" ADD CONSTRAINT "Task_assignedCreatorId_fkey" FOREIGN KEY ("assignedCreatorId") REFERENCES "CreatorProfile"("id") ON DELETE SET NULL ON UPDATE CASCADE;
