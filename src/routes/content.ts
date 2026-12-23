import { Router } from "express";
import { ContentStatus, Role } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { requireAuth, requireRoles } from "../middleware/auth";
import { canClientReviewContent, hasFutureSchedule, validateContentTransition } from "../lib/content-workflow";

export const contentRouter = Router();
contentRouter.use(requireAuth);

const platforms = ["INSTAGRAM", "YOUTUBE", "FACEBOOK", "LINKEDIN", "TIKTOK"] as const;
const formats = ["REEL", "SHORT", "VIDEO", "CAROUSEL", "IMAGE", "STORY", "POST"] as const;
const createSchema = z.object({
  title: z.string().trim().min(2).max(160),
  platform: z.enum(platforms),
  format: z.enum(formats),
  campaign: z.string().trim().max(120).optional(),
  caption: z.string().trim().min(1).max(5000),
  assetUrl: z.string().url().max(2000).refine(v => v.startsWith("https://"), "Asset URL must use HTTPS").optional().or(z.literal("")),
  scheduledAt: z.string().datetime().nullable().optional(),
  status: z.nativeEnum(ContentStatus).optional()
});
const updateSchema = createSchema.partial().extend({ reviewNote: z.string().trim().max(1000).nullable().optional() })
  .refine(v => Object.keys(v).length > 0, { message: "Provide at least one field" });

contentRouter.get("/", requireRoles(Role.ADMIN, Role.STAFF, Role.CLIENT), async (req, res, next) => {
  try {
    const posts = await prisma.contentPost.findMany({
      where: {
        organizationId: req.auth!.organizationId,
        ...(req.auth!.role === Role.CLIENT ? { status: { not: ContentStatus.DRAFT } } : {})
      },
      orderBy: [{ scheduledAt: "asc" }, { updatedAt: "desc" }],
      take: 200,
      select: { id: true, title: true, platform: true, format: true, campaign: true, caption: true, assetUrl: true, scheduledAt: true, publishedAt: true, status: true, reviewNote: true, createdAt: true, updatedAt: true, createdBy: { select: { name: true } } }
    });
    return res.json({ posts });
  } catch (error) { return next(error); }
});

contentRouter.post("/", requireRoles(Role.ADMIN, Role.STAFF), async (req, res, next) => {
  try {
    const parsed = createSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Invalid content details", details: parsed.error.flatten() });
    const status = parsed.data.status || "DRAFT";
    if (status !== "DRAFT" && status !== "IN_REVIEW") return res.status(400).json({ error: "New content must start as DRAFT or IN_REVIEW" });
    if (parsed.data.scheduledAt && !hasFutureSchedule(new Date(parsed.data.scheduledAt))) return res.status(400).json({ error: "Scheduled date must be in the future" });
    const post = await prisma.contentPost.create({
      data: { ...parsed.data, assetUrl: parsed.data.assetUrl || null, scheduledAt: parsed.data.scheduledAt ? new Date(parsed.data.scheduledAt) : null, status, organizationId: req.auth!.organizationId, createdByUserId: req.auth!.userId },
      select: { id: true, title: true, platform: true, format: true, campaign: true, caption: true, assetUrl: true, scheduledAt: true, publishedAt: true, status: true, reviewNote: true, createdAt: true, updatedAt: true }
    });
    return res.status(201).json({ post });
  } catch (error) { return next(error); }
});

contentRouter.patch("/:postId", async (req, res, next) => {
  try {
    const id = z.string().min(1).max(30).safeParse(req.params.postId);
    const parsed = updateSchema.safeParse(req.body);
    if (!id.success || !parsed.success) return res.status(400).json({ error: "Invalid content update" });
    const existing = await prisma.contentPost.findFirst({ where: { id: id.data, organizationId: req.auth!.organizationId } });
    if (!existing) return res.status(404).json({ error: "Content item not found" });
    const data = parsed.data;

    if (req.auth!.role === Role.CLIENT) {
      if (!data.status || !canClientReviewContent(existing.status, data.status)) {
        return res.status(403).json({ error: "Clients can only approve or request changes on items awaiting review" });
      }
      // Compare both status and version timestamp so even same-status edits cannot overwrite newer work.
      const updated = await prisma.contentPost.updateMany({
        where: { id: existing.id, organizationId: req.auth!.organizationId, status: existing.status, updatedAt: existing.updatedAt },
        data: { status: data.status, reviewNote: data.reviewNote ?? null }
      });
      if (!updated.count) return res.status(409).json({ error: "Content changed; refresh and review again" });
      const post = await prisma.contentPost.findFirst({
        where: { id: existing.id, organizationId: req.auth!.organizationId },
        select: { id: true, status: true, reviewNote: true, updatedAt: true }
      });
      return res.json({ post });
    }

    if (req.auth!.role !== Role.ADMIN && req.auth!.role !== Role.STAFF) return res.status(403).json({ error: "Not allowed" });
    const nextStatus = data.status ?? existing.status;
    const effectiveScheduledAt = data.scheduledAt === undefined ? existing.scheduledAt : (data.scheduledAt ? new Date(data.scheduledAt) : null);
    if (data.scheduledAt !== undefined && data.scheduledAt !== null && !hasFutureSchedule(effectiveScheduledAt)) {
      return res.status(400).json({ error: "Scheduled date must be in the future" });
    }
    const enteringScheduled = existing.status !== ContentStatus.SCHEDULED && nextStatus === ContentStatus.SCHEDULED;
    if (enteringScheduled && !hasFutureSchedule(effectiveScheduledAt)) {
      return res.status(400).json({ error: "Choose a future scheduled date before scheduling" });
    }
    if (nextStatus === ContentStatus.SCHEDULED && data.scheduledAt === null) {
      return res.status(400).json({ error: "Scheduled content must have a future scheduled date" });
    }
    const transitionError = validateContentTransition(existing.status, nextStatus, Boolean(effectiveScheduledAt));
    if (transitionError === "APPROVE_BEFORE_SCHEDULING") return res.status(400).json({ error: "Approve this content before scheduling" });
    if (transitionError === "SCHEDULE_DATE_REQUIRED") return res.status(400).json({ error: "Add a scheduled date before scheduling" });
    if (transitionError === "APPROVE_AND_SCHEDULE_BEFORE_PUBLISH") return res.status(400).json({ error: "Approve and schedule this content before marking it published" });

    const updated = await prisma.contentPost.updateMany({
      where: { id: existing.id, organizationId: req.auth!.organizationId, status: existing.status, updatedAt: existing.updatedAt },
      data: {
        title: data.title, platform: data.platform, format: data.format, campaign: data.campaign,
        caption: data.caption, assetUrl: data.assetUrl === undefined ? undefined : (data.assetUrl || null),
        scheduledAt: data.scheduledAt === undefined ? undefined : (data.scheduledAt ? new Date(data.scheduledAt) : null),
        status: nextStatus, reviewNote: data.reviewNote,
        publishedAt: nextStatus === ContentStatus.PUBLISHED ? (existing.publishedAt || new Date()) : undefined
      }
    });
    if (!updated.count) return res.status(409).json({ error: "Content item changed; refresh and try again" });
    const post = await prisma.contentPost.findFirst({
      where: { id: existing.id, organizationId: req.auth!.organizationId },
      select: { id: true, title: true, platform: true, format: true, campaign: true, caption: true, assetUrl: true, scheduledAt: true, publishedAt: true, status: true, reviewNote: true, createdAt: true, updatedAt: true }
    });
    return res.json({ post });
  } catch (error) { return next(error); }
});

contentRouter.delete("/:postId", requireRoles(Role.ADMIN, Role.STAFF), async (req, res, next) => {
  try {
    const id = z.string().min(1).max(30).safeParse(req.params.postId);
    if (!id.success) return res.status(400).json({ error: "Invalid content ID" });
    const result = await prisma.contentPost.deleteMany({ where: { id: id.data, organizationId: req.auth!.organizationId, status: { not: ContentStatus.PUBLISHED } } });
    if (!result.count) return res.status(404).json({ error: "Unpublished content item not found" });
    return res.json({ success: true });
  } catch (error) { return next(error); }
});
