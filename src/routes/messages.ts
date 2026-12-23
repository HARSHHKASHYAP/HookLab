import { Router } from "express";
import rateLimit from "express-rate-limit";
import { Role } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { requireAuth } from "../middleware/auth";
import { canCreatorAccessProject, isClientProjectOwner } from "../lib/access";

export const messagesRouter = Router();
messagesRouter.use(requireAuth);

// Project conversations are authenticated, but still need an account-level send limit
// so a compromised session or runaway client cannot flood a workspace inbox.
const projectMessageLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: Number(process.env.PROJECT_MESSAGE_RATE_LIMIT || 30),
  keyGenerator: req => req.auth!.userId,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many messages. Please wait a minute before sending again." }
});

async function accessibleProject(projectId: string, userId: string, role: Role, organizationId: string) {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: { id: true, organizationId: true, clientUserId: true, sourceLead: { select: { assignedCreatorId: true, createdByUserId: true } } }
  });
  if (!project) return null;

  if (role === Role.CLIENT) {
    return isClientProjectOwner(project, userId) ? project : null;
  }
  if (role !== Role.CREATOR) {
    return project.organizationId === organizationId ? project : null;
  }

  const profile = await prisma.creatorProfile.findUnique({ where: { userId }, select: { id: true } });
  if (!profile) return null;
  const assignedTask = await prisma.task.findFirst({
    where: { projectId, assignedCreatorId: profile.id },
    select: { id: true }
  });
  return canCreatorAccessProject(project, Boolean(assignedTask), profile.id) ? project : null;
}

messagesRouter.get("/:projectId/messages", async (req, res, next) => {
  try {
    const parsed = z.string().min(1).max(30).safeParse(req.params.projectId);
    if (!parsed.success) return res.status(400).json({ error: "Invalid project ID" });
    const project = await accessibleProject(parsed.data, req.auth!.userId, req.auth!.role, req.auth!.organizationId);
    if (!project) return res.status(404).json({ error: "Project or conversation not found" });

    const messages = await prisma.projectMessage.findMany({
      where: { projectId: project.id },
      orderBy: { createdAt: "desc" },
      take: 100,
      select: { id: true, content: true, authorUserId: true, createdAt: true, author: { select: { name: true } } }
    });
    return res.json({ messages: messages.reverse() });
  } catch (error) { return next(error); }
});

const messageSchema = z.object({
  content: z.string().trim().min(1).max(2000)
});

messagesRouter.post("/:projectId/messages", projectMessageLimiter, async (req, res, next) => {
  try {
    const parsedId = z.string().min(1).max(30).safeParse(req.params.projectId);
    const parsedBody = messageSchema.safeParse(req.body);
    if (!parsedId.success || !parsedBody.success) return res.status(400).json({ error: "Message must contain 1 to 2000 characters" });

    const project = await accessibleProject(parsedId.data, req.auth!.userId, req.auth!.role, req.auth!.organizationId);
    if (!project) return res.status(404).json({ error: "Project or conversation not found" });

    const message = await prisma.projectMessage.create({
      data: { projectId: project.id, authorUserId: req.auth!.userId, content: parsedBody.data.content },
      select: { id: true, content: true, authorUserId: true, createdAt: true, author: { select: { name: true } } }
    });
    return res.status(201).json({ message });
  } catch (error) { return next(error); }
});
