import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { authRouter } from "./routes/auth";
import { leadsRouter } from "./routes/leads";
import { projectsRouter } from "./routes/projects";
import { creatorsRouter } from "./routes/creators";
import { businessesRouter } from "./routes/businesses";
import { collaborationsRouter } from "./routes/collaborations";
import { usersRouter } from "./routes/users";
import { financeRouter } from "./routes/finance";
import { billingRouter } from "./routes/billing";
import { activityRouter } from "./routes/activity";
import { messagesRouter } from "./routes/messages";
import { contentRouter } from "./routes/content";
import { academyRouter } from "./routes/academy";
import { securityRouter } from "./routes/security";
import { prisma } from "./lib/prisma";

const app = express();
// Render runs the service behind one trusted reverse proxy. This lets Express
// rate limiting use the forwarded client IP without trusting arbitrary proxies.
app.set("trust proxy", 1);
const port = Number(process.env.PORT || 4000);
const allowedOrigins = (process.env.CORS_ORIGIN || "http://localhost:5173").split(",").map(v => v.trim());

app.disable("x-powered-by");
app.use(helmet());
app.use(cors({ origin: (origin, callback) => {
  if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
  return callback(new Error("Origin is not allowed by CORS"));
} }));
app.use(express.json({ limit: "32kb" }));

// A tighter limit on authentication endpoints reduces password-guessing and signup abuse.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.AUTH_RATE_LIMIT || 10),
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many authentication attempts. Please try again later." }
});
// Apply the stricter password/signup limiter only to sensitive auth actions.
 // Authenticated identity reads should not consume the login-attempt budget.
app.use("/api/auth/login", authLimiter);
app.use("/api/auth/register", authLimiter);
app.use("/api/auth/profile", authLimiter);
app.use("/api/auth/password", authLimiter);
app.use(rateLimit({ windowMs: 15 * 60 * 1000, limit: 120, standardHeaders: "draft-7", legacyHeaders: false }));

app.get("/api/health", (_req, res) => res.json({ status: "ok", service: "hooklab-api", timestamp: new Date().toISOString() }));
app.get("/api/health/ready", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return res.json({ status: "ready", service: "hooklab-api" });
  } catch {
    return res.status(503).json({ status: "not_ready", service: "hooklab-api" });
  }
});
app.use("/api/auth", authRouter);
app.use("/api/leads", leadsRouter);
app.use("/api/projects", projectsRouter);
app.use("/api/creators", creatorsRouter);
app.use("/api/businesses", businessesRouter);
app.use("/api/collaborations", collaborationsRouter);
app.use("/api/users", usersRouter);
app.use("/api/finance", financeRouter);
app.use("/api/billing", billingRouter);
app.use("/api/activity", activityRouter);
app.use("/api/projects", messagesRouter);
app.use("/api/content", contentRouter);
app.use("/api/academy", academyRouter);
app.use("/api/security", securityRouter);

app.use((_req, res) => res.status(404).json({ error: "Route not found" }));
app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error("API error:", error instanceof Error ? error.message : "Unknown error");
  return res.status(500).json({ error: "Something went wrong. Please try again." });
});

const server = app.listen(port, () => {
  console.log(`HookLab API listening on port ${port}`);
});

async function shutdown() {
  server.close();
  await prisma.$disconnect();
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
