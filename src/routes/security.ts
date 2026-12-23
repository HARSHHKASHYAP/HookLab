import { Router } from "express";
import { Role } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { requireAuth, requireRoles } from "../middleware/auth";
import { canManageUnassignedPlatformLeads } from "../lib/access";

export const securityRouter = Router();

securityRouter.get("/auth-events", requireAuth, requireRoles(Role.ADMIN), async (req, res, next) => {
  try {
    if (!canManageUnassignedPlatformLeads(req.auth!.userId)) {
      return res.status(403).json({ error: "Platform owner access required" });
    }
    const now = Date.now();
    const since15m = new Date(now - 15 * 60 * 1000);
    const since24h = new Date(now - 24 * 60 * 60 * 1000);
    const since7d = new Date(now - 7 * 24 * 60 * 60 * 1000);
    const [failed15m, failed24h, success24h, passwordChanges7d, recent] = await Promise.all([
      prisma.authEvent.count({ where: { type: "LOGIN_FAILURE", createdAt: { gte: since15m } } }),
      prisma.authEvent.count({ where: { type: "LOGIN_FAILURE", createdAt: { gte: since24h } } }),
      prisma.authEvent.count({ where: { type: "LOGIN_SUCCESS", createdAt: { gte: since24h } } }),
      prisma.authEvent.count({ where: { type: "PASSWORD_CHANGED", createdAt: { gte: since7d } } }),
      prisma.authEvent.findMany({
        where: { createdAt: { gte: since24h } },
        orderBy: { createdAt: "desc" },
        take: 30,
        select: { type: true, createdAt: true }
      })
    ]);
    return res.json({
      window: { since24h: since24h.toISOString(), since7d: since7d.toISOString() },
      metrics: { failed15m, failed24h, success24h, passwordChanges7d },
      alert: failed15m >= 5 ? "ELEVATED_FAILURE_VOLUME" : "NORMAL",
      events: recent.map(event => ({ type: event.type, at: event.createdAt }))
    });
  } catch (error) { return next(error); }
});
