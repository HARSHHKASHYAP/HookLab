import { Router } from "express";
import { z } from "zod";
import { LeadStatus, Role } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { requireAuth, requireRoles } from "../middleware/auth";

export const leadsRouter = Router();

const leadSchema = z.object({
  name: z.string().trim().min(2).max(80),
  phone: z.string().trim().min(7).max(30),
  email: z.string().trim().email().max(180).optional().or(z.literal("")),
  brand: z.string().trim().max(120).optional(),
  service: z.string().trim().max(120).optional(),
  message: z.string().trim().max(2000).optional(),
  consent: z.literal(true)
});

// Public intake endpoint. Rate limited globally; production should add CAPTCHA and abuse monitoring.
leadsRouter.post("/", async (req, res, next) => {
  try {
    const parsed = leadSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Please provide valid contact details and consent", details: parsed.error.flatten() });
    const { consent, ...data } = parsed.data;
    const lead = await prisma.lead.create({
      data: { ...data, email: data.email || null, consentAt: new Date() },
      select: { id: true, status: true, createdAt: true }
    });
    return res.status(201).json({ message: "Enquiry received", lead });
  } catch (error) { next(error); }
});

leadsRouter.get("/", requireAuth, requireRoles(Role.ADMIN, Role.STAFF), async (req, res, next) => {
  try {
    const scope = req.auth!.role === Role.ADMIN
      ? { OR: [{ organizationId: req.auth!.organizationId }, { organizationId: null }] }
      : { organizationId: req.auth!.organizationId };
    const leads = await prisma.lead.findMany({ where: scope, orderBy: { createdAt: "desc" }, take: 100 });
    return res.json({ leads });
  } catch (error) { next(error); }
});

const leadStatusSchema = z.object({ status: z.nativeEnum(LeadStatus) });
leadsRouter.patch("/:leadId", requireAuth, requireRoles(Role.ADMIN, Role.STAFF), async (req, res, next) => {
  try {
    const parsed = leadStatusSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Invalid enquiry status" });
    const leadId = Array.isArray(req.params.leadId) ? req.params.leadId[0] : req.params.leadId;
    if (!leadId) return res.status(400).json({ error: "Invalid enquiry ID" });
    const scope = req.auth!.role === Role.ADMIN
      ? { OR: [{ organizationId: req.auth!.organizationId }, { organizationId: null }] }
      : { organizationId: req.auth!.organizationId };
    const updated = await prisma.lead.updateMany({
      where: { id: leadId, ...scope },
      data: { status: parsed.data.status }
    });
    if (!updated.count) return res.status(404).json({ error: "Enquiry not found" });
    const lead = await prisma.lead.findFirst({ where: { id: leadId, ...scope } });
    return res.json({ lead });
  } catch (error) { return next(error); }
});
