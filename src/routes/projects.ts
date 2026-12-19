import { Router } from "express";
import { MilestoneStatus, ProjectStatus, Role } from "@prisma/client";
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
      select: { id: true, name: true, description: true, status: true, dueAt: true, createdAt: true, updatedAt: true, milestones: { orderBy: { sortOrder: "asc" }, select: { id: true, title: true, description: true, status: true, dueAt: true, sortOrder: true } } }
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

const createMilestoneSchema = z.object({ title: z.string().trim().min(2).max(120), description: z.string().trim().max(1000).optional(), dueAt: z.string().datetime().nullable().optional() });
const updateMilestoneSchema = z.object({ title: z.string().trim().min(2).max(120).optional(), description: z.string().trim().max(1000).nullable().optional(), status: z.nativeEnum(MilestoneStatus).optional(), dueAt: z.string().datetime().nullable().optional() }).refine(data => Object.keys(data).length > 0, { message: "Provide at least one field to update" });

projectsRouter.post("/:projectId/milestones", requireRoles(Role.ADMIN, Role.STAFF), async (req, res, next) => {
  try {
    const projectId = z.string().min(1).max(30).safeParse(req.params.projectId);
    const parsed = createMilestoneSchema.safeParse(req.body);
    if (!projectId.success || !parsed.success) return res.status(400).json({ error: "Invalid milestone details" });
    const project = await prisma.project.findFirst({ where: { id: projectId.data, organizationId: req.auth!.organizationId }, select: { id: true } });
    if (!project) return res.status(404).json({ error: "Project not found" });
    const count = await prisma.milestone.count({ where: { projectId: project.id } });
    const milestone = await prisma.milestone.create({ data: { projectId: project.id, title: parsed.data.title, description: parsed.data.description, dueAt: parsed.data.dueAt ? new Date(parsed.data.dueAt) : null, sortOrder: count }, select: { id: true, title: true, description: true, status: true, dueAt: true, sortOrder: true } });
    return res.status(201).json({ milestone });
  } catch (error) { return next(error); }
});
projectsRouter.patch("/:projectId/milestones/:milestoneId", requireRoles(Role.ADMIN, Role.STAFF), async (req, res, next) => {
  try {
    const projectId = z.string().min(1).max(30).safeParse(req.params.projectId);
    const milestoneId = z.string().min(1).max(30).safeParse(req.params.milestoneId);
    const parsed = updateMilestoneSchema.safeParse(req.body);
    if (!projectId.success || !milestoneId.success || !parsed.success) return res.status(400).json({ error: "Invalid milestone update" });
    const project = await prisma.project.findFirst({ where: { id: projectId.data, organizationId: req.auth!.organizationId }, select: { id: true } });
    if (!project) return res.status(404).json({ error: "Project not found" });
    const data = { ...parsed.data, dueAt: parsed.data.dueAt === undefined ? undefined : parsed.data.dueAt === null ? null : new Date(parsed.data.dueAt) };
    const updated = await prisma.milestone.updateMany({ where: { id: milestoneId.data, projectId: project.id }, data });
    if (!updated.count) return res.status(404).json({ error: "Milestone not found" });
    const milestone = await prisma.milestone.findFirst({ where: { id: milestoneId.data, projectId: project.id } });
    return res.json({ milestone });
  } catch (error) { return next(error); }
});
