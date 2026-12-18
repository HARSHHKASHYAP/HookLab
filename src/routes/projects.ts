import { Router } from "express";
import { ProjectStatus, Role } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { requireAuth, requireRoles } from "../middleware/auth";

export const projectsRouter = Router();

const createProjectSchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(2000).optional(),
  dueAt: z.string().datetime().optional()
});

const updateProjectSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(2000).nullable().optional(),
  status: z.nativeEnum(ProjectStatus).optional(),
  dueAt: z.string().datetime().nullable().optional()
}).refine(data => Object.keys(data).length > 0, { message: "Provide at least one field to update" });

projectsRouter.use(requireAuth);

// Every query is scoped to the authenticated organization; IDs alone never grant access.
projectsRouter.get("/", async (req, res, next) => {
  try {
    const projects = await prisma.project.findMany({
      where: { organizationId: req.auth!.organizationId },
      orderBy: { updatedAt: "desc" },
      take: 100,
      select: { id: true, name: true, description: true, status: true, dueAt: true, createdAt: true, updatedAt: true }
    });
    return res.json({ projects });
  } catch (error) { return next(error); }
});

projectsRouter.post("/", requireRoles(Role.ADMIN, Role.STAFF, Role.CLIENT), async (req, res, next) => {
  try {
    const parsed = createProjectSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Invalid project details", details: parsed.error.flatten() });
    const project = await prisma.project.create({
      data: {
        name: parsed.data.name,
        description: parsed.data.description,
        dueAt: parsed.data.dueAt ? new Date(parsed.data.dueAt) : null,
        organizationId: req.auth!.organizationId
      },
      select: { id: true, name: true, description: true, status: true, dueAt: true, createdAt: true, updatedAt: true }
    });
    return res.status(201).json({ project });
  } catch (error) { return next(error); }
});

projectsRouter.patch("/:projectId", requireRoles(Role.ADMIN, Role.STAFF), async (req, res, next) => {
  try {
    const parsed = updateProjectSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Invalid project update", details: parsed.error.flatten() });
    const projectId = z.string().min(1).max(30).safeParse(req.params.projectId);
    if (!projectId.success) return res.status(400).json({ error: "Invalid project ID" });

    const data = {
      ...parsed.data,
      dueAt: parsed.data.dueAt === undefined ? undefined : parsed.data.dueAt === null ? null : new Date(parsed.data.dueAt)
    };
    const updated = await prisma.project.updateMany({
      where: { id: projectId.data, organizationId: req.auth!.organizationId },
      data
    });
    if (updated.count === 0) return res.status(404).json({ error: "Project not found" });
    const project = await prisma.project.findFirst({
      where: { id: projectId.data, organizationId: req.auth!.organizationId },
      select: { id: true, name: true, description: true, status: true, dueAt: true, createdAt: true, updatedAt: true }
    });
    return res.json({ project });
  } catch (error) { return next(error); }
});
