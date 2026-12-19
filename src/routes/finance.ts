import { Router } from "express";
import { EarningStatus, Role } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { requireAuth, requireRoles } from "../middleware/auth";
import { calculateCreatorEarning, canRecordCreatorEarning } from "../lib/project-workflow";
import { canTransitionCreatorEarning } from "../lib/earning-workflow";

export const financeRouter = Router();
financeRouter.use(requireAuth);

financeRouter.get("/mine", requireRoles(Role.CREATOR), async (req, res, next) => {
  try {
    const profile = await prisma.creatorProfile.findUnique({ where: { userId: req.auth!.userId }, select: { id: true } });
    if (!profile) return res.json({ earnings: [] });
    const earnings = await prisma.creatorEarning.findMany({
      where: { creatorProfileId: profile.id }, orderBy: { createdAt: "desc" }, take: 100,
      select: { id: true, grossAmountPaise: true, platformFeePaise: true, creatorAmountPaise: true, status: true, note: true, paidAt: true, createdAt: true, project: { select: { name: true } } }
    });
    return res.json({ earnings });
  } catch (error) { return next(error); }
});

financeRouter.get("/", requireRoles(Role.ADMIN), async (req, res, next) => {
  try {
    const earnings = await prisma.creatorEarning.findMany({
      where: { project: { organizationId: req.auth!.organizationId } },
      orderBy: { createdAt: "desc" }, take: 200,
      select: { id: true, grossAmountPaise: true, platformFeePaise: true, creatorAmountPaise: true, status: true, note: true, paidAt: true, createdAt: true, project: { select: { id: true, name: true } }, creatorProfile: { select: { id: true, user: { select: { name: true, email: true } } } } }
    });
    return res.json({ earnings });
  } catch (error) { return next(error); }
});

const createSchema = z.object({
  projectId: z.string().min(1).max(30),
  creatorProfileId: z.string().min(1).max(30),
  grossAmountPaise: z.number().int().min(1).max(2000000000),
  platformFeeBps: z.number().int().min(0).max(10000),
  note: z.string().trim().max(500).optional()
});
financeRouter.post("/", requireRoles(Role.ADMIN), async (req, res, next) => {
  try {
    const parsed = createSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Invalid earning details" });
    const project = await prisma.project.findFirst({ where: { id: parsed.data.projectId, organizationId: req.auth!.organizationId }, select: { id: true } });
    if (!project) return res.status(404).json({ error: "Project not found" });
    const creator = await prisma.creatorProfile.findUnique({ where: { id: parsed.data.creatorProfileId }, select: { id: true } });
    if (!creator) return res.status(404).json({ error: "Creator not found" });
    // Earnings may only be recorded for a creator who has actually been assigned
    // at least one task on this project; this prevents cross-project ledger entries.
    const assignment = await prisma.task.findFirst({
      where: { projectId: project.id, assignedCreatorId: creator.id },
      select: { id: true }
    });
    if (!canRecordCreatorEarning(Boolean(assignment))) return res.status(400).json({ error: "Creator must be assigned to a project task before earnings can be recorded" });
    const split = calculateCreatorEarning(parsed.data.grossAmountPaise, parsed.data.platformFeeBps);
    if (!split) return res.status(400).json({ error: "Invalid earning calculation" });
    const { platformFeePaise, creatorAmountPaise } = split;
    const earning = await prisma.creatorEarning.create({
      data: { projectId: project.id, creatorProfileId: creator.id, grossAmountPaise: parsed.data.grossAmountPaise, platformFeePaise, creatorAmountPaise, note: parsed.data.note },
      select: { id: true, grossAmountPaise: true, platformFeePaise: true, creatorAmountPaise: true, status: true }
    });
    return res.status(201).json({ earning });
  } catch (error) { return next(error); }
});

financeRouter.patch("/:earningId/status", requireRoles(Role.ADMIN), async (req, res, next) => {
  try {
    const id = z.string().min(1).max(30).safeParse(req.params.earningId);
    const parsed = z.object({ status: z.nativeEnum(EarningStatus) }).safeParse(req.body);
    if (!id.success || !parsed.success) return res.status(400).json({ error: "Invalid earning status" });
    const record = await prisma.creatorEarning.findFirst({ where: { id: id.data, project: { organizationId: req.auth!.organizationId } }, select: { id: true, status: true, paidAt: true } });
    if (!record) return res.status(404).json({ error: "Earning record not found" });
    if (!canTransitionCreatorEarning(record.status, parsed.data.status)) return res.status(409).json({ error: "Earnings must move from PENDING to APPROVED to PAID" });
    const updated = await prisma.creatorEarning.updateMany({
      where: { id: record.id, status: record.status, project: { organizationId: req.auth!.organizationId } },
      data: { status: parsed.data.status, paidAt: parsed.data.status === "PAID" ? (record.paidAt || new Date()) : null }
    });
    if (updated.count === 0) return res.status(409).json({ error: "Earning status changed; refresh and try again" });
    const earning = await prisma.creatorEarning.findUnique({ where: { id: record.id }, select: { id: true, status: true, paidAt: true } });
    return res.json({ earning });
  } catch (error) { return next(error); }
});
