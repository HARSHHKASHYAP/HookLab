import { Router } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { LeadStatus, Role } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { requireAuth, requireRoles } from "../middleware/auth";
import { canManageUnassignedPlatformLeads } from "../lib/access";

export const leadsRouter = Router();

// Authenticated client briefs create persistent CRM records. Limit each account
// independently so one client cannot flood the enquiry pipeline.
const clientBriefLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.CLIENT_BRIEF_RATE_LIMIT || 5),
  keyGenerator: req => req.auth!.userId,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many briefs from this account. Please try again later." }
});

// Public enquiry forms are exposed to the internet; keep automated spam from
// overwhelming the lead inbox while leaving authenticated workspace flows alone.
const publicLeadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.PUBLIC_LEAD_RATE_LIMIT || 10),
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many enquiries from this network. Please try again later." }
});

const leadSchema = z.object({
  name: z.string().trim().min(2).max(80),
  phone: z.string().trim().min(7).max(30),
  email: z.string().trim().email().max(180).optional().or(z.literal("")),
  brand: z.string().trim().max(120).optional(),
  service: z.string().trim().max(120).optional(),
  message: z.string().trim().max(2000).optional(),
  consent: z.literal(true),
  // Hidden honeypot field: real visitors leave it empty; simple bots often fill every input.
  website: z.string().max(200).optional()
});

// Public website intake. Leads are unassigned until reviewed by an administrator.
leadsRouter.post("/", publicLeadLimiter, async (req, res, next) => {
  try {
    const parsed = leadSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Please provide valid contact details and consent", details: parsed.error.flatten() });
    const { consent, website, ...data } = parsed.data;
    // Return a normal success response without storing submissions caught by the honeypot.
    if (website?.trim()) return res.status(201).json({ message: "Enquiry received" });
    const lead = await prisma.lead.create({
      data: { ...data, email: data.email || null, consentAt: new Date() },
      select: { id: true, status: true, createdAt: true }
    });
    return res.status(201).json({ message: "Enquiry received", lead });
  } catch (error) { next(error); }
});

// Signed-in clients can submit a brief that stays linked to their account and workspace.
const clientBriefSchema = z.object({
  brand: z.string().trim().max(120).optional(),
  phone: z.string().trim().min(7).max(30).optional(),
  service: z.string().trim().min(2).max(120),
  message: z.string().trim().min(10).max(2000),
  consent: z.literal(true)
});
leadsRouter.post("/client", requireAuth, requireRoles(Role.CLIENT, Role.ADMIN, Role.STAFF), clientBriefLimiter, async (req, res, next) => {
  try {
    const parsed = clientBriefSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Please complete the brief and consent", details: parsed.error.flatten() });
    const user = await prisma.user.findUnique({ where: { id: req.auth!.userId }, select: { name: true, email: true, phone: true } });
    const phone = parsed.data.phone || user?.phone;
    if (!user || !phone) return res.status(400).json({ error: "Enter a valid phone number to send your brief" });
    const lead = await prisma.lead.create({
      data: {
        name: user.name, email: user.email, phone,
        brand: parsed.data.brand || null, service: parsed.data.service,
        message: parsed.data.message, consentAt: new Date(),
        organizationId: null, createdByUserId: req.auth!.userId
      },
      select: { id: true, status: true, createdAt: true }
    });
    return res.status(201).json({ message: "Brief sent to HookLab", lead });
  } catch (error) { return next(error); }
});

// Client can track only briefs created by their own account.
leadsRouter.get("/mine", requireAuth, requireRoles(Role.CLIENT, Role.ADMIN, Role.STAFF), async (req, res, next) => {
  try {
    const leads = await prisma.lead.findMany({
      where: { createdByUserId: req.auth!.userId },
      orderBy: { createdAt: "desc" }, take: 100,
      include: { assignedCreator: { select: { id: true, city: true, user: { select: { name: true } } } } }
    });
    return res.json({ leads });
  } catch (error) { return next(error); }
});

// Creators see only enquiries explicitly assigned to their own profile.
leadsRouter.get("/assigned", requireAuth, requireRoles(Role.CREATOR), async (req, res, next) => {
  try {
    const profile = await prisma.creatorProfile.findUnique({ where: { userId: req.auth!.userId }, select: { id: true } });
    if (!profile) return res.json({ leads: [] });
    const leads = await prisma.lead.findMany({
      where: { assignedCreatorId: profile.id },
      orderBy: { createdAt: "desc" }, take: 100,
      select: { id: true, name: true, phone: true, email: true, brand: true, service: true, message: true, status: true, createdAt: true }
    });
    return res.json({ leads });
  } catch (error) { return next(error); }
});

leadsRouter.get("/", requireAuth, requireRoles(Role.ADMIN, Role.STAFF), async (req, res, next) => {
  try {
    const scope = req.auth!.role === Role.ADMIN && canManageUnassignedPlatformLeads(req.auth!.userId)
      ? { OR: [{ organizationId: req.auth!.organizationId }, { organizationId: null, createdByUserId: null }] }
      : { organizationId: req.auth!.organizationId };
    const leads = await prisma.lead.findMany({
      where: scope, orderBy: { createdAt: "desc" }, take: 100,
      include: { assignedCreator: { select: { id: true, user: { select: { name: true } } } } }
    });
    return res.json({ leads });
  } catch (error) { return next(error); }
});

// Convert an accepted enquiry into a tracked project in the administrator's workspace.
leadsRouter.post("/:leadId/convert", requireAuth, requireRoles(Role.ADMIN, Role.STAFF), async (req, res, next) => {
  try {
    const leadId = z.string().min(1).max(30).safeParse(req.params.leadId);
    if (!leadId.success) return res.status(400).json({ error: "Invalid enquiry ID" });
    const scope = req.auth!.role === Role.ADMIN && canManageUnassignedPlatformLeads(req.auth!.userId)
      ? { OR: [{ organizationId: req.auth!.organizationId }, { organizationId: null, createdByUserId: null }] }
      : { organizationId: req.auth!.organizationId };
    const result = await prisma.$transaction(async tx => {
      const lead = await tx.lead.findFirst({ where: { id: leadId.data, ...scope } });
      if (!lead) return null;
      if (lead.projectId) {
        const existing = await tx.project.findUnique({ where: { id: lead.projectId }, select: { id: true, name: true, status: true } });
        return existing ? { project: existing, alreadyConverted: true } : null;
      }
      const project = await tx.project.create({
        data: {
          name: [lead.brand, lead.service || "HookLab project"].filter(Boolean).join(" — ").slice(0, 120),
          description: [lead.message, "Client contact: " + lead.name, "Phone: " + lead.phone, lead.email ? "Email: " + lead.email : ""].filter(Boolean).join("\n"),
          organizationId: req.auth!.organizationId
        },
        select: { id: true, name: true, status: true }
      });
      // Attach only if another request has not already converted this enquiry.
      const attached = await tx.lead.updateMany({
        where: { id: lead.id, projectId: null },
        data: { projectId: project.id, organizationId: req.auth!.organizationId, status: LeadStatus.WON }
      });
      if (!attached.count) {
        // A concurrent conversion won the race; remove this unused project and return the winner.
        await tx.project.delete({ where: { id: project.id } });
        const latest = await tx.lead.findUnique({
          where: { id: lead.id },
          include: { project: { select: { id: true, name: true, status: true } } }
        });
        return latest?.project ? { project: latest.project, alreadyConverted: true } : null;
      }
      return { project, alreadyConverted: false };
    });
    if (!result) return res.status(404).json({ error: "Enquiry not found" });
    return res.status(result.alreadyConverted ? 200 : 201).json(result);
  } catch (error) { return next(error); }
});

const adminUpdateSchema = z.object({
  status: z.nativeEnum(LeadStatus).optional(),
  assignedCreatorId: z.string().min(1).max(30).nullable().optional()
}).refine(data => Object.keys(data).length > 0, { message: "Provide a status or creator assignment" });

leadsRouter.patch("/:leadId", requireAuth, requireRoles(Role.ADMIN, Role.STAFF), async (req, res, next) => {
  try {
    const parsed = adminUpdateSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Invalid enquiry update" });
    const leadId = Array.isArray(req.params.leadId) ? req.params.leadId[0] : req.params.leadId;
    if (!leadId) return res.status(400).json({ error: "Invalid enquiry ID" });
    const scope = req.auth!.role === Role.ADMIN && canManageUnassignedPlatformLeads(req.auth!.userId)
      ? { OR: [{ organizationId: req.auth!.organizationId }, { organizationId: null, createdByUserId: null }] }
      : { organizationId: req.auth!.organizationId };
    if (parsed.data.assignedCreatorId) {
      const creator = await prisma.creatorProfile.findFirst({
        where: { id: parsed.data.assignedCreatorId, isPublic: true, isAvailable: true, user: { isActive: true } },
        select: { id: true }
      });
      if (!creator) return res.status(400).json({ error: "Choose a published creator who is available" });
    }
    const updated = await prisma.lead.updateMany({
      where: { id: leadId, ...scope },
      data: { status: parsed.data.status, assignedCreatorId: parsed.data.assignedCreatorId, ...(req.auth!.role === Role.ADMIN ? { organizationId: req.auth!.organizationId } : {}) }
    });
    if (!updated.count) return res.status(404).json({ error: "Enquiry not found" });
    const lead = await prisma.lead.findFirst({ where: { id: leadId, ...scope }, include: { assignedCreator: { select: { id: true, user: { select: { name: true } } } } } });
    return res.json({ lead });
  } catch (error) { return next(error); }
});

const creatorStatusSchema = z.object({ status: z.enum(["CONTACTED", "QUALIFIED", "LOST"]) });
leadsRouter.patch("/assigned/:leadId", requireAuth, requireRoles(Role.CREATOR), async (req, res, next) => {
  try {
    const parsed = creatorStatusSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Invalid assigned enquiry status" });
    const leadId = Array.isArray(req.params.leadId) ? req.params.leadId[0] : req.params.leadId;
    const profile = await prisma.creatorProfile.findUnique({ where: { userId: req.auth!.userId }, select: { id: true } });
    if (!leadId || !profile) return res.status(404).json({ error: "Assigned enquiry not found" });
    // Creators may progress an active enquiry, but cannot overwrite a
    // terminal LOST/WON outcome or reverse an administrator's conversion.
    const updated = await prisma.lead.updateMany({
      where: {
        id: leadId,
        assignedCreatorId: profile.id,
        status: { in: [LeadStatus.NEW, LeadStatus.CONTACTED, LeadStatus.QUALIFIED] }
      },
      data: { status: parsed.data.status }
    });
    if (!updated.count) return res.status(404).json({ error: "Assigned enquiry not found" });
    const lead = await prisma.lead.findUnique({ where: { id: leadId }, select: { id: true, status: true } });
    return res.json({ lead });
  } catch (error) { return next(error); }
});
