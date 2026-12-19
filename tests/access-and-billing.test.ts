import test from "node:test";
import assert from "node:assert/strict";
import { canCreatorAccessProject, isClientProjectOwner, isWorkspaceProject } from "../src/lib/access";
import { calculateInvoicePayment } from "../src/lib/invoice-payment";

test("client can access only a project created from their own brief", () => {
  const project = { sourceLead: { createdByUserId: "client-a" } };
  assert.equal(isClientProjectOwner(project, "client-a"), true);
  assert.equal(isClientProjectOwner(project, "client-b"), false);
  assert.equal(isClientProjectOwner({ sourceLead: null }, "client-a"), false);
});

test("creator can access a project only through an assigned task or assigned lead", () => {
  const project = { sourceLead: { assignedCreatorId: "creator-a" } };
  assert.equal(canCreatorAccessProject(project, false, "creator-a"), true);
  assert.equal(canCreatorAccessProject(project, true, "creator-b"), true);
  assert.equal(canCreatorAccessProject(project, false, "creator-b"), false);
  assert.equal(canCreatorAccessProject(project, false, ""), false);
});

test("workspace access requires an exact non-empty organization match", () => {
  assert.equal(isWorkspaceProject("org-a", "org-a"), true);
  assert.equal(isWorkspaceProject("org-a", "org-b"), false);
  assert.equal(isWorkspaceProject("org-a", ""), false);
});

test("invoice payment rejects draft invoices", () => {
  assert.deepEqual(calculateInvoicePayment(10000, 0, 1000, true), { ok: false, error: "DRAFT" });
});

test("invoice payment prevents overpayment and invalid balances", () => {
  assert.deepEqual(calculateInvoicePayment(10000, 9000, 1001, false), { ok: false, error: "OVERPAYMENT" });
  assert.deepEqual(calculateInvoicePayment(10000, 11000, 100, false), { ok: false, error: "INVALID_BALANCE" });
  assert.deepEqual(calculateInvoicePayment(10000, 0, 0, false), { ok: false, error: "INVALID_BALANCE" });
});

test("invoice payment calculates partial and full settlement in paise", () => {
  assert.deepEqual(calculateInvoicePayment(10000, 0, 2500, false), { ok: true, amountPaidPaise: 2500, status: "PARTIALLY_PAID" });
  assert.deepEqual(calculateInvoicePayment(10000, 7500, 2500, false), { ok: true, amountPaidPaise: 10000, status: "PAID" });
});
