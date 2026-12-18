ALTER TABLE "Lead" ADD COLUMN "createdByUserId" TEXT, ADD COLUMN "assignedCreatorId" TEXT;
ALTER TABLE "Lead" ADD CONSTRAINT "Lead_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Lead" ADD CONSTRAINT "Lead_assignedCreatorId_fkey" FOREIGN KEY ("assignedCreatorId") REFERENCES "CreatorProfile"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE INDEX "Lead_createdByUserId_idx" ON "Lead"("createdByUserId");
CREATE INDEX "Lead_assignedCreatorId_idx" ON "Lead"("assignedCreatorId");
