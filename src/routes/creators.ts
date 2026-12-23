import { Router } from "express";
import { Role } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { requireAuth, requireRoles } from "../middleware/auth";
import { canManageUnassignedPlatformLeads } from "../lib/access";

export const creatorsRouter = Router();

const profileSchema = z.object({
  bio: z.string().trim().max(1000).nullable().optional(),
  skills: z.array(z.string().trim().min(1).max(40)).max(15).optional(),
  portfolioUrl: z.string().url().max(500).refine(value => {
    try { return ["http:", "https:"].includes(new URL(value).protocol); } catch { return false; }
  }, "Portfolio URL must use http or https").nullable().optional(),
  instagramHandle: z.string().trim().max(50).regex(/^@?[a-zA-Z0-9._]*$/).nullable().optional(),
  city: z.string().trim().max(100).nullable().optional(),
  isAvailable: z.boolean().optional()
}).refine(data => Object.keys(data).length > 0, { message: "Provide at least one profile field" });

creatorsRouter.get("/public", async (req, res, next) => {
  try {
    const city = typeof req.query.city === "string" ? req.query.city.trim().slice(0, 100) : undefined;
    const creators = await prisma.creatorProfile.findMany({
      where: {
        isPublic: true,
        user: { isActive: true },
        ...(city ? { city: { equals: city, mode: "insensitive" as const } } : {})
      },
      orderBy: { updatedAt: "desc" },
      take: 50,
      select: { id: true, bio: true, skills: true, portfolioUrl: true, instagramHandle: true, city: true, isAvailable: true, user: { select: { name: true } } }
    });
    return res.json({ creators });
  } catch (error) { return next(error); }
});


creatorsRouter.get("/review", requireAuth, requireRoles(Role.ADMIN), async (req, res, next) => {
  try {
    if (!canManageUnassignedPlatformLeads(req.auth!.userId)) return res.status(403).json({ error: "Platform owner access required" });
    const creators = await prisma.creatorProfile.findMany({
      orderBy: [{ isPublic: "asc" }, { updatedAt: "desc" }],
      take: 200,
      select: { id: true, bio: true, skills: true, portfolioUrl: true, instagramHandle: true, city: true, isAvailable: true, isPublic: true, updatedAt: true, user: { select: { name: true, email: true } } }
    });
    return res.json({ creators });
  } catch (error) { return next(error); }
});

creatorsRouter.patch("/:creatorId/publication", requireAuth, requireRoles(Role.ADMIN), async (req, res, next) => {
  try {
    if (!canManageUnassignedPlatformLeads(req.auth!.userId)) return res.status(403).json({ error: "Platform owner access required" });
    const creatorId = z.string().min(1).max(30).safeParse(req.params.creatorId);
    const parsed = z.object({ isPublic: z.boolean() }).safeParse(req.body);
    if (!creatorId.success || !parsed.success) return res.status(400).json({ error: "Invalid creator publication update" });
    // Keep the active-account requirement in the same database write as publication.
    // A separate read followed by an update could publish a profile after the account
    // was disabled between those two operations.
    const updated = await prisma.creatorProfile.updateMany({
      where: {
        id: creatorId.data,
        ...(parsed.data.isPublic ? { user: { is: { isActive: true } } } : {})
      },
      data: { isPublic: parsed.data.isPublic }
    });
    if (!updated.count) {
      const exists = await prisma.creatorProfile.findUnique({
        where: { id: creatorId.data },
        select: { user: { select: { isActive: true } } }
      });
      if (!exists) return res.status(404).json({ error: "Creator profile not found" });
      if (parsed.data.isPublic && !exists.user.isActive) {
        return res.status(409).json({ error: "Inactive creator accounts cannot be published" });
      }
      return res.status(409).json({ error: "Creator publication state could not be updated" });
    }
    const profile = await prisma.creatorProfile.findUnique({
      where: { id: creatorId.data },
      select: { id: true, isPublic: true, isAvailable: true }
    });
    return res.json({ profile });
  } catch (error) { return next(error); }
});

creatorsRouter.use(requireAuth, requireRoles(Role.CREATOR));

creatorsRouter.get("/me", async (req, res, next) => {
  try {
    const profile = await prisma.creatorProfile.findUnique({ where: { userId: req.auth!.userId } });
    return res.json({ profile });
  } catch (error) { return next(error); }
});

creatorsRouter.put("/me", async (req, res, next) => {
  try {
    const parsed = profileSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Invalid creator profile", details: parsed.error.flatten() });
    const profile = await prisma.creatorProfile.upsert({
      where: { userId: req.auth!.userId },
      create: { userId: req.auth!.userId, ...parsed.data },
      update: parsed.data
    });
    return res.json({ profile });
  } catch (error) { return next(error); }
});
