import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { requireAuth } from "../middleware/auth";
import { canManageUnassignedPlatformLeads } from "../lib/access";

export const authRouter = Router();

async function recordAuthEvent(type: "LOGIN_SUCCESS" | "LOGIN_FAILURE" | "PASSWORD_CHANGED", userId?: string) {
  // Telemetry must never block authentication or password changes if the audit store is unavailable.
  try { await prisma.authEvent.create({ data: { type, userId: userId || null } }); } catch { /* fail open for telemetry only */ }
}

const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(180).transform(v => v.toLowerCase()),
  phone: z.string().trim().max(30).optional(),
  organizationName: z.string().trim().min(2).max(120),
  password: z.string().min(12).max(128),
  accountType: z.enum(["CLIENT", "CREATOR"]).default("CLIENT")
});

const loginSchema = z.object({
  email: z.string().trim().email().transform(v => v.toLowerCase()),
  password: z.string().min(1).max(128)
});

function signToken(userId: string, role: "CLIENT" | "ADMIN" | "STAFF" | "CREATOR", organizationId: string, sessionVersion = 0) {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) throw new Error("Server authentication is not configured");
  return jwt.sign({ userId, role, organizationId, sessionVersion }, secret, { expiresIn: "2h", issuer: "hooklab-api", audience: "hooklab-app" });
}

authRouter.post("/register", async (req, res, next) => {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Please check the registration details", details: parsed.error.flatten() });
    const { name, email, phone, organizationName, password, accountType } = parsed.data;
    const exists = await prisma.user.findUnique({ where: { email } });
    if (exists) return res.status(409).json({ error: "An account with this email already exists" });
    const passwordHash = await bcrypt.hash(password, 12);
    const result = await prisma.$transaction(async tx => {
      const organization = await tx.organization.create({ data: { name: organizationName } });
      const user = await tx.user.create({ data: { name, email, phone, passwordHash } });
      const membership = await tx.membership.create({
        data: { userId: user.id, organizationId: organization.id, role: accountType }
      });
      return { user, organization, membership };
    });
    const token = signToken(result.user.id, result.membership.role, result.organization.id, result.user.sessionVersion);
    return res.status(201).json({
      token,
      user: { id: result.user.id, name: result.user.name, email: result.user.email },
      organization: { id: result.organization.id, name: result.organization.name },
      expiresIn: 7200
    });
  } catch (error) {
    // The unique email constraint is the final guard against simultaneous registrations.
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
      return res.status(409).json({ error: "An account with this email already exists" });
    }
    return next(error);
  }
});

authRouter.post("/login", async (req, res, next) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Invalid email or password" });
    const user = await prisma.user.findUnique({ where: { email: parsed.data.email }, include: { memberships: { where: { isActive: true }, include: { organization: true }, take: 1 } } });
    if (!user || !user.isActive || !(await bcrypt.compare(parsed.data.password, user.passwordHash))) {
      await recordAuthEvent("LOGIN_FAILURE", user?.id);
      return res.status(401).json({ error: "Invalid email or password" });
    }
    const membership = user.memberships[0];
    if (!membership) return res.status(403).json({ error: "Account has no workspace membership" });
    const token = signToken(user.id, membership.role, membership.organizationId, user.sessionVersion);
    await recordAuthEvent("LOGIN_SUCCESS", user.id);
    return res.json({ token, user: { id: user.id, name: user.name, email: user.email }, organization: { id: membership.organization.id, name: membership.organization.name }, expiresIn: 7200 });
  } catch (error) { next(error); }
});

authRouter.get("/me", requireAuth, async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.auth!.userId }, select: { id: true, name: true, email: true, phone: true, isActive: true } });
    if (!user || !user.isActive) return res.status(401).json({ error: "Account is unavailable" });
    return res.json({ user, role: req.auth!.role, organizationId: req.auth!.organizationId, isPlatformOwner: req.auth!.role === "ADMIN" && canManageUnassignedPlatformLeads(user.id) });
  } catch (error) { next(error); }
});


const profileSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(180).transform(v => v.toLowerCase()),
  phone: z.string().trim().max(30).optional().nullable()
});

authRouter.patch("/profile", requireAuth, async (req, res, next) => {
  try {
    const parsed = profileSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Please provide a valid name, email, phone and current password" });
    const user = await prisma.user.findUnique({ where: { id: req.auth!.userId } });
    if (!user || !user.isActive || !(await bcrypt.compare(parsed.data.currentPassword, user.passwordHash))) {
      return res.status(401).json({ error: "Current password is incorrect" });
    }
    const emailOwner = await prisma.user.findUnique({ where: { email: parsed.data.email }, select: { id: true } });
    if (emailOwner && emailOwner.id !== user.id) return res.status(409).json({ error: "That email is already used by another account" });
    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { name: parsed.data.name, email: parsed.data.email, phone: parsed.data.phone?.trim() || null },
      select: { id: true, name: true, email: true, phone: true }
    });
    return res.json({ user: updated });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
      return res.status(409).json({ error: "That email is already used by another account" });
    }
    return next(error);
  }
});

const passwordChangeSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: z.string().min(12).max(128)
});

authRouter.patch("/password", requireAuth, async (req, res, next) => {
  try {
    const parsed = passwordChangeSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "New password must be 12–128 characters" });
    const user = await prisma.user.findUnique({ where: { id: req.auth!.userId } });
    if (!user || !user.isActive || !(await bcrypt.compare(parsed.data.currentPassword, user.passwordHash))) {
      return res.status(401).json({ error: "Current password is incorrect" });
    }
    if (await bcrypt.compare(parsed.data.newPassword, user.passwordHash)) {
      return res.status(400).json({ error: "Choose a password different from your current password" });
    }
    const passwordHash = await bcrypt.hash(parsed.data.newPassword, 12);
    await prisma.user.update({ where: { id: user.id }, data: { passwordHash, sessionVersion: { increment: 1 } } });
    await recordAuthEvent("PASSWORD_CHANGED", user.id);
    return res.json({ message: "Password updated successfully. Sign out and sign in again on other devices." });
  } catch (error) { return next(error); }
});
