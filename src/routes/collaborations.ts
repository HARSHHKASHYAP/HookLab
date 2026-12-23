import { Router } from "express";
import rateLimit from "express-rate-limit";
import { CollaborationStatus, Role } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { requireAuth, requireRoles } from "../middleware/auth";

export const collaborationsRouter = Router();

const requestLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.COLLABORATION_REQUEST_RATE_LIMIT || 8),
  keyGenerator: req => req.auth!.userId,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many collaboration requests. Please try again later." }
});

const createSchema = z.object({
  creatorProfileId: z.string().min(1).max(30),
  subject: z.string().trim().min(3).max(160),
  message: z.string().trim().min(20).max(2000)
});

collaborationsRouter.post("/", requireAuth, requireRoles(Role.ADMIN, Role.STAFF, Role.CLIENT), requestLimiter, async (req, res, next) => {
  try {
    const parsed = createSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Enter a subject and a collaboration brief", details: parsed.error.flatten() });
    const creator = await prisma.creatorProfile.findFirst({
      where: {
        id: parsed.data.creatorProfileId,
        isPublic: true,
        isAvailable: true,
        user: { isActive: true }
      },
      select: { id: true }
    });
    if (!creator) return res.status(404).json({ error: "Creator is not currently available for collaboration" });

    const existing = await prisma.creatorCollaboration.findFirst({
      where: {
        organizationId: req.auth!.organizationId,
        creatorProfileId: creator.id,
        status: CollaborationStatus.PENDING
      },
      select: { id: true }
    });
    if (existing) return res.status(409).json({ error: "You already have a pending request for this creator" });

    const collaboration = await prisma.creatorCollaboration.create({
      data: {
        organizationId: req.auth!.organizationId,
        requesterUserId: req.auth!.userId,
        creatorProfileId: creator.id,
        subject: parsed.data.subject,
        message: parsed.data.message
      },
      select: { id: true, subject: true, message: true, status: true, createdAt: true }
    });
    return res.status(201).json({ collaboration });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
      return res.status(409).json({ error: "You already have a pending request for this creator" });
    }
    return next(error);
  }
});

collaborationsRouter.get("/mine", requireAuth, requireRoles(Role.ADMIN, Role.STAFF, Role.CLIENT), async (req, res, next) => {
  try {
    const where = req.auth!.role === Role.CLIENT
      ? { requesterUserId: req.auth!.userId }
      : { organizationId: req.auth!.organizationId };
    const collaborations = await prisma.creatorCollaboration.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 100,
      select: {
        id: true, subject: true, message: true, status: true, responseNote: true, createdAt: true, respondedAt: true,
        creatorProfile: { select: { id: true, city: true, user: { select: { name: true } } } },
        requester: { select: { name: true } }
      }
    });
    return res.json({ collaborations });
  } catch (error) { return next(error); }
});

collaborationsRouter.get("/inbox", requireAuth, requireRoles(Role.CREATOR), async (req, res, next) => {
  try {
    const profile = await prisma.creatorProfile.findUnique({
      where: { userId: req.auth!.userId },
      select: { id: true }
    });
    if (!profile) return res.json({ collaborations: [] });
    const collaborations = await prisma.creatorCollaboration.findMany({
      where: { creatorProfileId: profile.id },
      orderBy: { createdAt: "desc" },
      take: 100,
      select: {
        id: true, subject: true, message: true, status: true, responseNote: true, createdAt: true, respondedAt: true,
        organization: { select: { name: true } },
        requester: { select: { name: true } }
      }
    });
    return res.json({ collaborations });
  } catch (error) { return next(error); }
});

const responseSchema = z.object({
  status: z.enum(["ACCEPTED", "DECLINED"]),
  responseNote: z.string().trim().max(1000).optional()
});

collaborationsRouter.patch("/:collaborationId/response", requireAuth, requireRoles(Role.CREATOR), async (req, res, next) => {
  try {
    const id = z.string().min(1).max(30).safeParse(req.params.collaborationId);
    const parsed = responseSchema.safeParse(req.body);
    if (!id.success || !parsed.success) return res.status(400).json({ error: "Invalid collaboration response" });
    const profile = await prisma.creatorProfile.findUnique({
      where: { userId: req.auth!.userId },
      select: { id: true }
    });
    if (!profile) return res.status(404).json({ error: "Creator profile not found" });
    const updated = await prisma.creatorCollaboration.updateMany({
      where: { id: id.data, creatorProfileId: profile.id, status: CollaborationStatus.PENDING },
      data: {
        status: parsed.data.status,
        responseNote: parsed.data.responseNote || null,
        respondedAt: new Date()
      }
    });
    if (!updated.count) return res.status(404).json({ error: "Pending collaboration request not found" });
    const collaboration = await prisma.creatorCollaboration.findUnique({
      where: { id: id.data },
      select: { id: true, status: true, responseNote: true, respondedAt: true }
    });
    return res.json({ collaboration });
  } catch (error) { return next(error); }
});


collaborationsRouter.post("/:collaborationId/project", requireAuth, requireRoles(Role.ADMIN, Role.STAFF), async (req, res, next) => {
  try {
    const id = z.string().min(1).max(30).safeParse(req.params.collaborationId);
    if (!id.success) return res.status(400).json({ error: "Invalid collaboration ID" });
    const result = await prisma.$transaction(async tx => {
      const collaboration = await tx.creatorCollaboration.findFirst({
        where: { id: id.data, organizationId: req.auth!.organizationId, status: CollaborationStatus.ACCEPTED, projectId: null },
        select: { id: true, subject: true, message: true, creatorProfileId: true, requesterUserId: true }
      });
      if (!collaboration) return null;
      const project = await tx.project.create({
        data: {
          name: collaboration.subject,
          description: collaboration.message,
          organizationId: req.auth!.organizationId,
          clientUserId: collaboration.requesterUserId,
          tasks: { create: { title: collaboration.subject, description: collaboration.message.slice(0, 1000), assignedCreatorId: collaboration.creatorProfileId } }
        },
        select: { id: true, name: true, status: true, tasks: { select: { id: true, assignedCreatorId: true } } }
      });
      const linked = await tx.creatorCollaboration.updateMany({
        where: { id: collaboration.id, organizationId: req.auth!.organizationId, status: CollaborationStatus.ACCEPTED, projectId: null },
        data: { projectId: project.id }
      });
      if (!linked.count) throw new Error("COLLABORATION_ALREADY_CONVERTED");
      return project;
    });
    if (!result) return res.status(409).json({ error: "Only an accepted, unconverted collaboration can become a project" });
    return res.status(201).json({ project: result });
  } catch (error) {
    if (error instanceof Error && error.message === "COLLABORATION_ALREADY_CONVERTED") return res.status(409).json({ error: "This collaboration already has a project" });
    return next(error);
  }
});
