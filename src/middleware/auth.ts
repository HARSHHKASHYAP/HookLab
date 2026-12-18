import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { Role } from "@prisma/client";

export type AuthUser = { userId: string; role: Role; organizationId: string };
const validRoles = new Set<string>(Object.values(Role));

declare global {
  namespace Express {
    interface Request { auth?: AuthUser }
  }
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  const token = header?.startsWith("Bearer ") ? header.slice(7).trim() : null;
  if (!token) return res.status(401).json({ error: "Authentication required" });

  try {
    const secret = process.env.JWT_SECRET;
    if (!secret || secret.length < 32) throw new Error("JWT_SECRET is not configured securely");

    const decoded = jwt.verify(token, secret, {
      algorithms: ["HS256"],
      issuer: "hooklab-api",
      audience: "hooklab-app"
    });
    if (typeof decoded !== "object" || decoded === null ||
        typeof decoded.userId !== "string" || !decoded.userId ||
        typeof decoded.organizationId !== "string" || !decoded.organizationId ||
        typeof decoded.role !== "string" || !validRoles.has(decoded.role)) {
      return res.status(401).json({ error: "Invalid session" });
    }

    req.auth = {
      userId: decoded.userId,
      organizationId: decoded.organizationId,
      role: decoded.role as Role
    };
    return next();
  } catch {
    return res.status(401).json({ error: "Invalid or expired session" });
  }
}

export function requireRoles(...roles: Role[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.auth || !roles.includes(req.auth.role)) {
      return res.status(403).json({ error: "You do not have permission to do this" });
    }
    return next();
  };
}
