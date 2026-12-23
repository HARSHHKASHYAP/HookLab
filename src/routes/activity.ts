import { Router } from "express";
import { Role } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { requireAuth } from "../middleware/auth";
import { canManageUnassignedPlatformLeads } from "../lib/access";

export const activityRouter = Router();
activityRouter.use(requireAuth);

activityRouter.get("/", async (req, res, next) => {
  try {
    const role = req.auth!.role;
    const organizationId = req.auth!.organizationId;
    const items: Array<{ id: string; type: string; title: string; detail: string; at: Date; href: string }> = [];
    const add = (id: string, type: string, title: string, detail: string, at: Date, href: string) =>
      items.push({ id, type, title, detail, at, href });

    if (role === Role.ADMIN || role === Role.STAFF || role === Role.CLIENT) {
      const [projects, invoices, leads] = await Promise.all([
        prisma.project.findMany({ where: role === Role.CLIENT ? { OR: [{ clientUserId: req.auth!.userId }, { sourceLead: { is: { createdByUserId: req.auth!.userId } } }] } : { organizationId }, orderBy: { updatedAt: "desc" }, take: 20, select: { id: true, name: true, status: true, updatedAt: true } }),
        prisma.invoice.findMany({ where: { project: role === Role.CLIENT ? { OR: [{ clientUserId: req.auth!.userId }, { sourceLead: { is: { createdByUserId: req.auth!.userId } } }] } : { organizationId } }, orderBy: { updatedAt: "desc" }, take: 20, select: { id: true, invoiceNumber: true, status: true, amountPaidPaise: true, amountPaise: true, updatedAt: true } }),
        role === Role.ADMIN || role === Role.STAFF
          ? prisma.lead.findMany({ where: role === Role.ADMIN && canManageUnassignedPlatformLeads(req.auth!.userId)
            ? { OR: [{ organizationId }, { organizationId: null, createdByUserId: null }] }
            : { organizationId }, orderBy: { createdAt: "desc" }, take: 20, select: { id: true, brand: true, service: true, status: true, createdAt: true } })
          : prisma.lead.findMany({ where: { createdByUserId: req.auth!.userId }, orderBy: { createdAt: "desc" }, take: 20, select: { id: true, brand: true, service: true, status: true, createdAt: true } })
      ]);
      for (const p of projects) add("project-"+p.id, "project", "Project updated: "+p.name, "Current status: "+p.status, p.updatedAt, "projects");
      for (const i of invoices) add("invoice-"+i.id, "billing", "Invoice "+i.invoiceNumber, i.status+" · ₹"+(i.amountPaidPaise/100).toFixed(2)+" paid of ₹"+(i.amountPaise/100).toFixed(2), i.updatedAt, "billing");
      for (const l of leads) add("lead-"+l.id, "enquiry", (l.service || "Enquiry")+(l.brand ? " · "+l.brand : ""), "Enquiry status: "+l.status, l.createdAt, role === Role.CLIENT ? "myenquiries" : "leads");
    }

    if (role === Role.CREATOR) {
      const profile = await prisma.creatorProfile.findUnique({ where: { userId: req.auth!.userId }, select: { id: true } });
      if (profile) {
        const [tasks, leads, earnings] = await Promise.all([
          prisma.task.findMany({ where: { assignedCreatorId: profile.id }, orderBy: { updatedAt: "desc" }, take: 30, select: { id: true, title: true, status: true, updatedAt: true, project: { select: { name: true } } } }),
          prisma.lead.findMany({ where: { assignedCreatorId: profile.id }, orderBy: { createdAt: "desc" }, take: 20, select: { id: true, service: true, brand: true, status: true, createdAt: true } }),
          prisma.creatorEarning.findMany({ where: { creatorProfileId: profile.id }, orderBy: { updatedAt: "desc" }, take: 20, select: { id: true, status: true, creatorAmountPaise: true, updatedAt: true, project: { select: { name: true } } } })
        ]);
        for (const t of tasks) add("task-"+t.id, "task", "Task: "+t.title, (t.project.name || "Project")+" · "+t.status, t.updatedAt, "tasks");
        for (const l of leads) add("lead-"+l.id, "enquiry", "Assigned enquiry: "+(l.service || l.brand || "New brief"), "Status: "+l.status, l.createdAt, "assigned");
        for (const e of earnings) add("earning-"+e.id, "finance", "Earning update: "+e.project.name, e.status+" · ₹"+(e.creatorAmountPaise/100).toFixed(2), e.updatedAt, "finance");
      }
    }

    items.sort((a, b) => b.at.getTime() - a.at.getTime());
    return res.json({ activities: items.slice(0, 50) });
  } catch (error) { return next(error); }
});
