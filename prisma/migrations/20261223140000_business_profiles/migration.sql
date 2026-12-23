CREATE TABLE "BusinessProfile" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "tagline" VARCHAR(160),
    "description" VARCHAR(1000),
    "websiteUrl" VARCHAR(500),
    "industry" VARCHAR(80),
    "city" VARCHAR(100),
    "isPublic" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BusinessProfile_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "BusinessProfile_organizationId_key" ON "BusinessProfile"("organizationId");
CREATE INDEX "BusinessProfile_isPublic_city_idx" ON "BusinessProfile"("isPublic", "city");
CREATE INDEX "BusinessProfile_industry_idx" ON "BusinessProfile"("industry");

ALTER TABLE "BusinessProfile"
ADD CONSTRAINT "BusinessProfile_organizationId_fkey"
FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
