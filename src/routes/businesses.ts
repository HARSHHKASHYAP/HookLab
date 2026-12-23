import { Router } from "express";
import { Role } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { requireAuth, requireRoles } from "../middleware/auth";

export const businessesRouter = Router();

const businessProfileSchema = z.object({
  tagline: z.string().trim().max(160).nullable().optional(),
  description: z.string().trim().max(1000).nullable().optional(),
  websiteUrl: z.string().url().max(500).refine(value => {
    try { return ["http:", "https:"].includes(new URL(value).protocol); } catch { return false; }
  }, "Website URL must use http or https").nullable().optional(),
  industry: z.string().trim().max(80).nullable().optional(),
  city: z.string().trim().max(100).nullable().optional(),
  isPublic: z.boolean().optional()
}).refine(data => Object.keys(data).length > 0, { message: "Provide at least one business profile field" });

businessesRouter.get("/public", async (req, res, next) => {
  try {
    const city = typeof req.query.city === "string" ? req.query.city.trim().slice(0, 100) : undefined;
    const industry = typeof req.query.industry === "string" ? req.query.industry.trim().slice(0, 80) : undefined;
    const profiles = await prisma.businessProfile.findMany({
      where: {
        isPublic: true,
        ...(city ? { city: { equals: city, mode: "insensitive" as const } } : {}),
        ...(industry ? { industry: { equals: industry, mode: "insensitive" as const } } : {})
      },
      orderBy: { updatedAt: "desc" },
      take: 50,
      select: {
        id: true, tagline: true, description: true, websiteUrl: true,
        industry: true, city: true, updatedAt: true,
        organization: { select: { name: true } }
      }
    });
    return res.json({ businesses: profiles });
  } catch (error) { return next(error); }
});

businessesRouter.get("/me", requireAuth, requireRoles(Role.ADMIN), async (req, res, next) => {
  try {
    const profile = await prisma.businessProfile.findUnique({
      where: { organizationId: req.auth!.organizationId }
    });
    return res.json({ profile });
  } catch (error) { return next(error); }
});

businessesRouter.put("/me", requireAuth, requireRoles(Role.ADMIN), async (req, res, next) => {
  try {
    const parsed = businessProfileSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Invalid business profile", details: parsed.error.flatten() });
    const profile = await prisma.businessProfile.upsert({
      where: { organizationId: req.auth!.organizationId },
      create: { organizationId: req.auth!.organizationId, ...parsed.data },
      update: parsed.data
    });
    return res.json({ profile });
  } catch (error) { return next(error); }
});
