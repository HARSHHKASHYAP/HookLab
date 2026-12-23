ALTER TABLE "CreatorCollaboration" ADD COLUMN "projectId" TEXT;
CREATE UNIQUE INDEX "CreatorCollaboration_projectId_key" ON "CreatorCollaboration"("projectId");
ALTER TABLE "CreatorCollaboration"
ADD CONSTRAINT "CreatorCollaboration_projectId_fkey"
FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE SET NULL ON UPDATE CASCADE;
