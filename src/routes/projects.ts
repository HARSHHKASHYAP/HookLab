import { Router } from "express";
import { MilestoneStatus, ProjectStatus, Role } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { requireAuth, requireRoles } from "../middleware/auth";
import { getDeliveryReviewUpdate, validateClientFinalReview } from "../lib/project-workflow";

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
    // Clients and staff see their workspace projects. Creators only see projects
    // with a task assigned to their own profile, and only those assigned tasks.
    let creatorProfileId: string | null = null;
    if (req.auth!.role === Role.CREATOR) {
      const profile = await prisma.creatorProfile.findUnique({
        where: { userId: req.auth!.userId },
        select: { id: true }
      });
      if (!profile) return res.json({ projects: [] });
      creatorProfileId = profile.id;
    }
    const projects = await prisma.project.findMany({
      where: creatorProfileId
        ? { OR: [{ tasks: { some: { assignedCreatorId: creatorProfileId } } }, { sourceLead: { is: { assignedCreatorId: creatorProfileId } } }] }
        : req.auth!.role === Role.CLIENT
          ? { OR: [{ clientUserId: req.auth!.userId }, { sourceLead: { is: { createdByUserId: req.auth!.userId } } }] }
          : { organizationId: req.auth!.organizationId },
      orderBy: { updatedAt: "desc" },
      take: 100,
      select: {
        id: true, name: true, description: true, status: true, clientApprovalStatus: true, clientReviewNote: true, clientApprovedAt: true, dueAt: true, createdAt: true, updatedAt: true,
        milestones: { orderBy: { sortOrder: "asc" }, select: { id: true, title: true, description: true, status: true, dueAt: true, sortOrder: true } },
        tasks: {
          ...(creatorProfileId ? { where: { assignedCreatorId: creatorProfileId } } : {}),
          orderBy: { sortOrder: "asc" },
          select: { id: true, title: true, description: true, status: true, deliveryStatus: true, deliveryUrl: true, deliveryNote: true, reviewNote: true, submittedAt: true, reviewedAt: true, dueAt: true, assignedCreatorId: true, assignedCreator: { select: { user: { select: { name: true } } } } }
        }
      }
    });
    return res.json({ projects });
  } catch (error) { return next(error); }
});

projectsRouter.post("/", requireRoles(Role.ADMIN, Role.STAFF), async (req, res, next) => {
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

    const current = await prisma.project.findFirst({
      where: { id: projectId.data, organizationId: req.auth!.organizationId },
      select: { status: true, clientApprovalStatus: true }
    });
    if (!current) return res.status(404).json({ error: "Project not found" });
    if (current.status === ProjectStatus.COMPLETED) {
      return res.status(409).json({ error: "Client-approved completed projects are locked" });
    }
    if (parsed.data.status === ProjectStatus.COMPLETED && current.clientApprovalStatus !== "APPROVED") {
      return res.status(409).json({ error: "Client must approve the final delivery before project completion" });
    }
    const data = {
      ...parsed.data,
      dueAt: parsed.data.dueAt === undefined ? undefined : parsed.data.dueAt === null ? null : new Date(parsed.data.dueAt)
    };
    const updated = await prisma.project.updateMany({
      where: {
        id: projectId.data,
        organizationId: req.auth!.organizationId,
        ...(parsed.data.status === ProjectStatus.COMPLETED ? { clientApprovalStatus: "APPROVED" } : {}),
        status: { not: ProjectStatus.COMPLETED }
      },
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
    const project = await prisma.project.findFirst({ where: { id: projectId.data, organizationId: req.auth!.organizationId }, select: { id: true, status: true } });
    if (!project) return res.status(404).json({ error: "Project not found" });
    if (project.status === ProjectStatus.COMPLETED) return res.status(409).json({ error: "Completed projects are locked" });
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
    const project = await prisma.project.findFirst({ where: { id: projectId.data, organizationId: req.auth!.organizationId }, select: { id: true, status: true } });
    if (!project) return res.status(404).json({ error: "Project not found" });
    if (project.status === ProjectStatus.COMPLETED) return res.status(409).json({ error: "Completed projects are locked" });
    const data = { ...parsed.data, dueAt: parsed.data.dueAt === undefined ? undefined : parsed.data.dueAt === null ? null : new Date(parsed.data.dueAt) };
    const updated = await prisma.milestone.updateMany({ where: { id: milestoneId.data, projectId: project.id }, data });
    if (!updated.count) return res.status(404).json({ error: "Milestone not found" });
    const milestone = await prisma.milestone.findFirst({ where: { id: milestoneId.data, projectId: project.id } });
    return res.json({ milestone });
  } catch (error) { return next(error); }
});


projectsRouter.get("/tasks/assigned", requireRoles(Role.CREATOR), async (req, res, next) => {
  try {
    const profile = await prisma.creatorProfile.findUnique({ where: { userId: req.auth!.userId }, select: { id: true } });
    if (!profile) return res.json({ tasks: [] });
    const tasks = await prisma.task.findMany({ where: { assignedCreatorId: profile.id }, orderBy: [{ status: "asc" }, { dueAt: "asc" }, { createdAt: "desc" }], take: 100, select: { id: true, title: true, description: true, status: true, deliveryStatus: true, deliveryUrl: true, deliveryNote: true, reviewNote: true, submittedAt: true, reviewedAt: true, dueAt: true, project: { select: { id: true, name: true } } } });
    return res.json({ tasks });
  } catch (error) { return next(error); }
});

const createTaskSchema = z.object({ title: z.string().trim().min(2).max(120), description: z.string().trim().max(1000).optional(), dueAt: z.string().datetime().nullable().optional(), assignedCreatorId: z.string().min(1).max(30).nullable().optional() });
const updateTaskSchema = createTaskSchema.partial().extend({ status: z.nativeEnum(MilestoneStatus).optional() }).refine(data => Object.keys(data).length > 0, { message: "Provide at least one field to update" });

projectsRouter.post("/:projectId/tasks", requireRoles(Role.ADMIN, Role.STAFF), async (req, res, next) => {
  try {
    const projectId = z.string().min(1).max(30).safeParse(req.params.projectId);
    const parsed = createTaskSchema.safeParse(req.body);
    if (!projectId.success || !parsed.success) return res.status(400).json({ error: "Invalid task details" });
    const project = await prisma.project.findFirst({ where: { id: projectId.data, organizationId: req.auth!.organizationId }, select: { id: true, status: true } });
    if (!project) return res.status(404).json({ error: "Project not found" });
    if (project.status === ProjectStatus.COMPLETED) return res.status(409).json({ error: "Completed projects are locked" });
    if (parsed.data.assignedCreatorId) {
      const creator = await prisma.creatorProfile.findFirst({ where: { id: parsed.data.assignedCreatorId, isPublic: true, isAvailable: true, user: { isActive: true } }, select: { id: true } });
      if (!creator) return res.status(400).json({ error: "Choose a published creator who is available" });
    }
    const count = await prisma.task.count({ where: { projectId: project.id } });
    const task = await prisma.task.create({ data: { projectId: project.id, title: parsed.data.title, description: parsed.data.description, dueAt: parsed.data.dueAt ? new Date(parsed.data.dueAt) : null, assignedCreatorId: parsed.data.assignedCreatorId || null, sortOrder: count }, select: { id: true, title: true, description: true, status: true, dueAt: true, assignedCreatorId: true } });
    return res.status(201).json({ task });
  } catch (error) { return next(error); }
});

projectsRouter.patch("/:projectId/tasks/:taskId", requireRoles(Role.ADMIN, Role.STAFF), async (req, res, next) => {
  try {
    const projectId = z.string().min(1).max(30).safeParse(req.params.projectId);
    const taskId = z.string().min(1).max(30).safeParse(req.params.taskId);
    const parsed = updateTaskSchema.safeParse(req.body);
    if (!projectId.success || !taskId.success || !parsed.success) return res.status(400).json({ error: "Invalid task update" });
    const project = await prisma.project.findFirst({ where: { id: projectId.data, organizationId: req.auth!.organizationId }, select: { id: true, status: true } });
    if (!project) return res.status(404).json({ error: "Project not found" });
    if (project.status === ProjectStatus.COMPLETED) return res.status(409).json({ error: "Completed projects are locked" });
    if (parsed.data.assignedCreatorId) {
      const creator = await prisma.creatorProfile.findFirst({ where: { id: parsed.data.assignedCreatorId, isPublic: true, isAvailable: true, user: { isActive: true } }, select: { id: true } });
      if (!creator) return res.status(400).json({ error: "Choose a published creator who is available" });
    }
    const data = { ...parsed.data, dueAt: parsed.data.dueAt === undefined ? undefined : parsed.data.dueAt === null ? null : new Date(parsed.data.dueAt) };
    const updated = await prisma.task.updateMany({ where: { id: taskId.data, projectId: project.id }, data });
    if (!updated.count) return res.status(404).json({ error: "Task not found" });
    const task = await prisma.task.findUnique({ where: { id: taskId.data }, select: { id: true, title: true, status: true, assignedCreatorId: true } });
    return res.json({ task });
  } catch (error) { return next(error); }
});

const deliverySchema = z.object({ deliveryUrl: z.string().url().max(2000).optional().or(z.literal("")), deliveryNote: z.string().trim().max(2000).optional() }).refine(data => Boolean(data.deliveryUrl?.trim() || data.deliveryNote?.trim()), { message: "Add a delivery link or note" });
const deliveryReviewSchema = z.object({ status: z.enum(["APPROVED", "CHANGES_REQUESTED"]), reviewNote: z.string().trim().max(1000).optional() });

projectsRouter.post("/tasks/assigned/:taskId/delivery", requireRoles(Role.CREATOR), async (req, res, next) => {
  try {
    const taskId = z.string().min(1).max(30).safeParse(req.params.taskId);
    const parsed = deliverySchema.safeParse(req.body);
    if (!taskId.success || !parsed.success) return res.status(400).json({ error: "Add a valid delivery link or note", details: parsed.success ? undefined : parsed.error.flatten() });
    const profile = await prisma.creatorProfile.findUnique({ where: { userId: req.auth!.userId }, select: { id: true } });
    if (!profile) return res.status(404).json({ error: "Assigned task not found" });
    const task = await prisma.$transaction(async tx => {
      const assigned = await tx.task.findFirst({
        where: { id: taskId.data, assignedCreatorId: profile.id },
        select: { id: true, projectId: true }
      });
      if (!assigned) return null;
      // Final approval and every delivery mutation lock the same project row.
      // This serializes a resubmission against the client's finalization transaction.
      await tx.$queryRaw`SELECT "id" FROM "Project" WHERE "id" = ${assigned.projectId} FOR UPDATE`;
      const project = await tx.project.findFirst({
        where: { id: assigned.projectId },
        select: { status: true }
      });
      if (!project || project.status === ProjectStatus.COMPLETED) return null;
      const updated = await tx.task.updateMany({
        where: { id: assigned.id, assignedCreatorId: profile.id, projectId: assigned.projectId },
        data: { deliveryUrl: parsed.data.deliveryUrl?.trim() || null, deliveryNote: parsed.data.deliveryNote?.trim() || null, deliveryStatus: "IN_REVIEW", submittedAt: new Date(), reviewedAt: null, reviewNote: null, status: "IN_PROGRESS" }
      });
      if (!updated.count) return null;
      return tx.task.findUnique({ where: { id: assigned.id }, select: { id: true, deliveryStatus: true, submittedAt: true } });
    });
    if (!task) return res.status(404).json({ error: "Assigned task not found" });
    return res.json({ task });
  } catch (error) { return next(error); }
});

projectsRouter.patch("/:projectId/tasks/:taskId/review", requireRoles(Role.ADMIN, Role.STAFF), async (req, res, next) => {
  try {
    const projectId = z.string().min(1).max(30).safeParse(req.params.projectId);
    const taskId = z.string().min(1).max(30).safeParse(req.params.taskId);
    const parsed = deliveryReviewSchema.safeParse(req.body);
    if (!projectId.success || !taskId.success || !parsed.success) return res.status(400).json({ error: "Invalid delivery review" });
    const project = await prisma.project.findFirst({ where: { id: projectId.data, organizationId: req.auth!.organizationId }, select: { id: true, status: true } });
    if (!project) return res.status(404).json({ error: "Project not found" });
    if (project.status === ProjectStatus.COMPLETED) return res.status(409).json({ error: "Completed projects are locked" });
    const taskState = await prisma.task.findFirst({ where: { id: taskId.data, projectId: project.id }, select: { deliveryStatus: true } });
    if (!taskState) return res.status(404).json({ error: "Pending delivery not found" });
    const review = getDeliveryReviewUpdate(taskState.deliveryStatus, parsed.data.status);
    if (!review.ok) return res.status(404).json({ error: "Pending delivery not found" });
    const updated = await prisma.task.updateMany({ where: { id: taskId.data, projectId: project.id, deliveryStatus: "IN_REVIEW", project: { status: { not: ProjectStatus.COMPLETED } } }, data: { deliveryStatus: review.deliveryStatus, reviewNote: parsed.data.reviewNote || null, reviewedAt: new Date(), status: review.taskStatus } });
    if (!updated.count) return res.status(404).json({ error: "Pending delivery not found" });
    const task = await prisma.task.findUnique({ where: { id: taskId.data }, select: { id: true, deliveryStatus: true, reviewNote: true, reviewedAt: true, status: true } });
    return res.json({ task });
  } catch (error) { return next(error); }
});
projectsRouter.patch("/tasks/assigned/:taskId", requireRoles(Role.CREATOR), async (req, res, next) => {
  try {
    const taskId = z.string().min(1).max(30).safeParse(req.params.taskId);
    const parsed = z.object({ status: z.enum(["TODO", "IN_PROGRESS", "BLOCKED"]) }).safeParse(req.body);
    if (!taskId.success || !parsed.success) return res.status(400).json({ error: "Invalid task status" });
    const profile = await prisma.creatorProfile.findUnique({ where: { userId: req.auth!.userId }, select: { id: true } });
    if (!profile) return res.status(404).json({ error: "Assigned task not found" });
    const updated = await prisma.task.updateMany({ where: { id: taskId.data, assignedCreatorId: profile.id, project: { status: { not: ProjectStatus.COMPLETED } } }, data: { status: parsed.data.status } });
    if (!updated.count) return res.status(404).json({ error: "Assigned task not found" });
    return res.json({ task: { id: taskId.data, status: parsed.data.status } });
  } catch (error) { return next(error); }
});


const clientApprovalSchema = z.object({
  status: z.enum(["APPROVED", "CHANGES_REQUESTED"]),
  reviewNote: z.string().trim().max(1000).optional()
});

projectsRouter.patch("/:projectId/client-approval", requireRoles(Role.CLIENT), async (req, res, next) => {
  try {
    const projectId = z.string().min(1).max(30).safeParse(req.params.projectId);
    const parsed = clientApprovalSchema.safeParse(req.body);
    if (!projectId.success || !parsed.success) return res.status(400).json({ error: "Invalid client approval response" });
    const project = await prisma.project.findFirst({
      where: { id: projectId.data, OR: [{ clientUserId: req.auth!.userId }, { sourceLead: { is: { createdByUserId: req.auth!.userId } } }] },
      select: { id: true, status: true, tasks: { select: { deliveryStatus: true } } }
    });
    if (!project) return res.status(404).json({ error: "Project not found" });
    const reviewEligibility = validateClientFinalReview(project.status, project.tasks.map(task => task.deliveryStatus));
    if (!reviewEligibility.ok) {
      const message = reviewEligibility.error === "NOT_IN_REVIEW"
        ? "This project is not awaiting your final review"
        : "All assigned task deliveries must be approved by HookLab before client review";
      return res.status(409).json({ error: message });
    }
    const approved = parsed.data.status === "APPROVED";
    const accepted = await prisma.$transaction(async tx => {
      // Use the same row lock as creator delivery mutations. Whichever operation
      // acquires it first completes before the other re-checks project/task state.
      await tx.$queryRaw`SELECT "id" FROM "Project" WHERE "id" = ${project.id} FOR UPDATE`;
      const latest = await tx.project.findFirst({
        where: {
          id: project.id,
          status: ProjectStatus.REVIEW,
          OR: [{ clientUserId: req.auth!.userId }, { sourceLead: { is: { createdByUserId: req.auth!.userId } } }],
          // Re-check the complete delivery set in the same write that closes the project.
          // This prevents a creator resubmission racing with final client approval.
          tasks: { some: {}, every: { deliveryStatus: "APPROVED" } }
        },
        select: { tasks: { select: { deliveryStatus: true } } }
      });
      if (!latest) return false;
      const latestEligibility = validateClientFinalReview(ProjectStatus.REVIEW, latest.tasks.map(task => task.deliveryStatus));
      if (!latestEligibility.ok) return false;
      const updated = await tx.project.updateMany({
        where: {
          id: project.id,
          status: ProjectStatus.REVIEW,
          OR: [{ clientUserId: req.auth!.userId }, { sourceLead: { is: { createdByUserId: req.auth!.userId } } }],
          // Keep this predicate on the actual UPDATE too; the earlier read is not a lock.
          tasks: { some: {}, every: { deliveryStatus: "APPROVED" } }
        },
        data: {
          clientApprovalStatus: parsed.data.status,
          clientReviewNote: parsed.data.reviewNote?.trim() || null,
          clientApprovedAt: approved ? new Date() : null,
          status: approved ? ProjectStatus.COMPLETED : ProjectStatus.ACTIVE
        }
      });
      if (!updated.count) return false;
      if (approved) {
        // Only pre-existing ledger entries are approved; never invent payout amounts or mark them paid.
        await tx.creatorEarning.updateMany({
          where: { projectId: project.id, status: "PENDING" },
          data: { status: "APPROVED", note: "Client approved final project delivery" }
        });
      }
      return true;
    });
    if (!accepted) return res.status(409).json({ error: "Project review state changed. Refresh and try again." });
    return res.json({ project: { id: project.id, status: approved ? ProjectStatus.COMPLETED : ProjectStatus.ACTIVE, clientApprovalStatus: parsed.data.status, clientReviewNote: parsed.data.reviewNote?.trim() || null } });
  } catch (error) { return next(error); }
});
