import { randomUUID } from "node:crypto";
import { Router } from "express";
import { InvoiceStatus, Role } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { requireAuth, requireRoles } from "../middleware/auth";
import { calculateInvoicePayment } from "../lib/invoice-payment";

export const billingRouter = Router();
billingRouter.use(requireAuth);

const invoiceSelect = {
  id: true, invoiceNumber: true, amountPaise: true, amountPaidPaise: true,
  status: true, dueAt: true, note: true, createdAt: true,
  project: { select: { id: true, name: true } },
  payments: { orderBy: { paidAt: "desc" as const }, select: { id: true, amountPaise: true, method: true, reference: true, paidAt: true } }
};

billingRouter.get("/", requireRoles(Role.ADMIN, Role.CLIENT), async (req, res, next) => {
  try {
    const invoices = await prisma.invoice.findMany({
      where: req.auth!.role === Role.CLIENT
        ? { project: { OR: [{ clientUserId: req.auth!.userId }, { sourceLead: { is: { createdByUserId: req.auth!.userId } } }] } }
        : { project: { organizationId: req.auth!.organizationId } },
      orderBy: { createdAt: "desc" }, take: 200, select: invoiceSelect
    });
    const now = Date.now();
    return res.json({ invoices: invoices.map(invoice => ({
      ...invoice,
      status: invoice.status !== "PAID" && invoice.status !== "DRAFT" && invoice.dueAt && invoice.dueAt.getTime() < now ? "OVERDUE" : invoice.status
    })) });
  } catch (error) { return next(error); }
});

const createSchema = z.object({
  projectId: z.string().min(1).max(30),
  amountPaise: z.number().int().min(1).max(2000000000),
  dueAt: z.string().datetime().nullable().optional(),
  note: z.string().trim().max(1000).optional()
});
billingRouter.post("/", requireRoles(Role.ADMIN), async (req, res, next) => {
  try {
    const parsed = createSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Invalid invoice details" });
    const project = await prisma.project.findFirst({
      where: { id: parsed.data.projectId, organizationId: req.auth!.organizationId },
      select: { id: true }
    });
    if (!project) return res.status(404).json({ error: "Project not found" });
    const invoice = await prisma.invoice.create({
      data: {
        invoiceNumber: "HL-" + new Date().getFullYear() + "-" + randomUUID().slice(0, 8).toUpperCase(),
        projectId: project.id,
        amountPaise: parsed.data.amountPaise,
        dueAt: parsed.data.dueAt ? new Date(parsed.data.dueAt) : null,
        note: parsed.data.note
      },
      select: invoiceSelect
    });
    return res.status(201).json({ invoice });
  } catch (error) { return next(error); }
});

billingRouter.post("/:invoiceId/send", requireRoles(Role.ADMIN), async (req, res, next) => {
  try {
    const id = z.string().min(1).max(30).safeParse(req.params.invoiceId);
    if (!id.success) return res.status(400).json({ error: "Invalid invoice ID" });
    const invoice = await prisma.invoice.findFirst({
      where: { id: id.data, project: { organizationId: req.auth!.organizationId } },
      select: { id: true, status: true, amountPaidPaise: true }
    });
    if (!invoice) return res.status(404).json({ error: "Invoice not found" });
    if (invoice.status === "DRAFT") {
      await prisma.invoice.update({ where: { id: invoice.id }, data: { status: "SENT" } });
    }
    return res.json({ ok: true });
  } catch (error) { return next(error); }
});

const paymentSchema = z.object({
  amountPaise: z.number().int().min(1).max(2000000000),
  method: z.enum(["UPI", "BANK_TRANSFER", "CASH", "CARD", "OTHER"]).optional(),
  reference: z.string().trim().max(120).optional(),
  paidAt: z.string().datetime().optional()
});
billingRouter.post("/:invoiceId/payments", requireRoles(Role.ADMIN), async (req, res, next) => {
  try {
    const id = z.string().min(1).max(30).safeParse(req.params.invoiceId);
    const parsed = paymentSchema.safeParse(req.body);
    if (!id.success || !parsed.success) return res.status(400).json({ error: "Invalid payment details" });
    const result = await prisma.$transaction(async tx => {
      const invoice = await tx.invoice.findFirst({
        where: { id: id.data, project: { organizationId: req.auth!.organizationId } },
        select: { id: true, status: true, amountPaise: true, amountPaidPaise: true }
      });
      if (!invoice) return { error: "NOT_FOUND" as const };
      const decision = calculateInvoicePayment(invoice.amountPaise, invoice.amountPaidPaise, parsed.data.amountPaise, invoice.status === "DRAFT");
      if (!decision.ok) return { error: decision.error };
      const nextPaid = decision.amountPaidPaise;
      const status: InvoiceStatus = decision.status;
      const updated = await tx.invoice.updateMany({
        where: { id: invoice.id, amountPaidPaise: invoice.amountPaidPaise },
        data: { amountPaidPaise: { increment: parsed.data.amountPaise }, status }
      });
      if (!updated.count) return { error: "CONFLICT" as const };
      const payment = await tx.invoicePayment.create({
        data: {
          invoiceId: invoice.id,
          amountPaise: parsed.data.amountPaise,
          method: parsed.data.method,
          reference: parsed.data.reference,
          paidAt: parsed.data.paidAt ? new Date(parsed.data.paidAt) : undefined
        },
        select: { id: true, amountPaise: true, method: true, reference: true, paidAt: true }
      });
      return { payment, status, amountPaidPaise: nextPaid };
    });
    if ("error" in result && result.error) {
      const messages = { NOT_FOUND: [404, "Invoice not found"], DRAFT: [400, "Send the invoice before recording a payment"], OVERPAYMENT: [400, "Payment exceeds the outstanding balance"], INVALID_BALANCE: [409, "Invoice balance is invalid; contact support"], CONFLICT: [409, "Invoice changed; refresh and try again"] } as const;
      const [code, message] = messages[result.error];
      return res.status(code).json({ error: message });
    }
    return res.status(201).json(result);
  } catch (error) { return next(error); }
});
