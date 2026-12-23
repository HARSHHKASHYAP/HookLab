ALTER TABLE "Project" ADD COLUMN "clientUserId" TEXT;
CREATE INDEX "Project_clientUserId_idx" ON "Project"("clientUserId");
ALTER TABLE "Project" ADD CONSTRAINT "Project_clientUserId_fkey" FOREIGN KEY ("clientUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
