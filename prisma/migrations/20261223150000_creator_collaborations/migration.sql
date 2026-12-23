CREATE TYPE "CollaborationStatus" AS ENUM ('PENDING', 'ACCEPTED', 'DECLINED');

CREATE TABLE "CreatorCollaboration" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "requesterUserId" TEXT NOT NULL,
    "creatorProfileId" TEXT NOT NULL,
    "subject" VARCHAR(160) NOT NULL,
    "message" VARCHAR(2000) NOT NULL,
    "status" "CollaborationStatus" NOT NULL DEFAULT 'PENDING',
    "responseNote" VARCHAR(1000),
    "respondedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CreatorCollaboration_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "CreatorCollaboration_creatorProfileId_status_createdAt_idx"
ON "CreatorCollaboration"("creatorProfileId", "status", "createdAt");
CREATE INDEX "CreatorCollaboration_organizationId_status_createdAt_idx"
ON "CreatorCollaboration"("organizationId", "status", "createdAt");
CREATE INDEX "CreatorCollaboration_requesterUserId_createdAt_idx"
ON "CreatorCollaboration"("requesterUserId", "createdAt");

ALTER TABLE "CreatorCollaboration"
ADD CONSTRAINT "CreatorCollaboration_organizationId_fkey"
FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "CreatorCollaboration"
ADD CONSTRAINT "CreatorCollaboration_requesterUserId_fkey"
FOREIGN KEY ("requesterUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "CreatorCollaboration"
ADD CONSTRAINT "CreatorCollaboration_creatorProfileId_fkey"
FOREIGN KEY ("creatorProfileId") REFERENCES "CreatorProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Prevent concurrent duplicate pending requests from different members of the same organization.
CREATE UNIQUE INDEX "CreatorCollaboration_pending_org_creator_key"
ON "CreatorCollaboration"("organizationId", "creatorProfileId")
WHERE "status" = 'PENDING';
