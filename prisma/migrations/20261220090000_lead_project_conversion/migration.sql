ALTER TABLE "Lead" ADD COLUMN "projectId" TEXT;
CREATE UNIQUE INDEX "Lead_projectId_key" ON "Lead"("projectId");
ALTER TABLE "Lead" ADD CONSTRAINT "Lead_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE SET NULL ON UPDATE CASCADE;
