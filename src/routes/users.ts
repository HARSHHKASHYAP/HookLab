import { Router } from "express";
import { z } from "zod";
import { Role } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { requireAuth, requireRoles } from "../middleware/auth";

export const usersRouter = Router();
usersRouter.get("/", requireAuth, requireRoles(Role.ADMIN), async (req, res, next) => {
  try {
    const memberships = await prisma.membership.findMany({
      where: { organizationId: req.auth!.organizationId },
      orderBy: { createdAt: "desc" },
      take: 200,
      select: {
        id: true, role: true, createdAt: true,
        user: { select: { id: true, name: true, email: true, phone: true, isActive: true, createdAt: true } }
      }
    });
    return res.json({ users: memberships.map(m => ({ membershipId: m.id, role: m.role, joinedAt: m.createdAt, ...m.user })) });
  } catch (error) { return next(error); }
});

// Admins can suspend or restore an account only inside their own workspace.
// The current administrator cannot lock themselves out of the workspace.
const userStatusSchema = z.object({ isActive: z.boolean() });

usersRouter.patch("/:userId/status", requireAuth, requireRoles(Role.ADMIN), async (req, res, next) => {
  try {
    const userId = z.string().min(1).max(30).safeParse(req.params.userId);
    const parsed = userStatusSchema.safeParse(req.body);
    if (!userId.success || !parsed.success) {
      return res.status(400).json({ error: "Provide a valid user ID and account status" });
    }
    if (userId.data === req.auth!.userId && parsed.data.isActive === false) {
      return res.status(409).json({ error: "You cannot deactivate your own administrator account" });
    }

    const updated = await prisma.user.updateMany({
      where: {
        id: userId.data,
        memberships: { some: { organizationId: req.auth!.organizationId } }
      },
      data: { isActive: parsed.data.isActive }
    });
    if (!updated.count) return res.status(404).json({ error: "Workspace user not found" });

    const user = await prisma.user.findUnique({
      where: { id: userId.data },
      select: { id: true, name: true, email: true, isActive: true }
    });
    return res.json({ user });
  } catch (error) { return next(error); }
});
