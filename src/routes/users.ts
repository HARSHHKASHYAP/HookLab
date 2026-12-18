import { Router } from "express";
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
