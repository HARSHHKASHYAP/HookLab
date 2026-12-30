import test from "node:test";
import assert from "node:assert/strict";
import { canAccessProjectConversation, canCreatorAccessProject, canManageUnassignedPlatformLeads, isClientProjectOwner, isWorkspaceProject } from "../src/lib/access";
import { calculateInvoicePayment } from "../src/lib/invoice-payment";
import {
  calculateCreatorEarning,
  canRecordCreatorEarning,
  getDeliveryReviewUpdate,
  validateClientFinalReview
} from "../src/lib/project-workflow";
import { canClientReviewContent, validateContentTransition } from "../src/lib/content-workflow";
import { canTransitionCreatorEarning } from "../src/lib/earning-workflow";

test("client can access only a project created from their own brief", () => {
  const project = { sourceLead: { createdByUserId: "client-a" } };
  assert.equal(isClientProjectOwner(project, "client-a"), true);
  assert.equal(isClientProjectOwner(project, "client-b"), false);
  assert.equal(isClientProjectOwner({ sourceLead: null }, "client-a"), false);
});

test("project conversation authorization isolates client, creator, and workspace roles", () => {
  const project = {
    organizationId: "org-a",
    clientUserId: "client-a",
    sourceLead: { createdByUserId: "brief-owner", assignedCreatorId: "creator-a" }
  };

  assert.equal(canAccessProjectConversation(project, "CLIENT", "client-a", "org-b"), true);
  assert.equal(canAccessProjectConversation(project, "CLIENT", "brief-owner", "org-b"), true);
  assert.equal(canAccessProjectConversation(project, "CLIENT", "client-b", "org-a"), false);
  assert.equal(canAccessProjectConversation(project, "CREATOR", "creator-user", "org-b", false, "creator-a"), true);
  assert.equal(canAccessProjectConversation(project, "CREATOR", "other-user", "org-a", false, "creator-b"), false);
  assert.equal(canAccessProjectConversation(project, "CREATOR", "creator-user", "org-a", true, "creator-b"), true);
  assert.equal(canAccessProjectConversation(project, "ADMIN", "admin-a", "org-a"), true);
  assert.equal(canAccessProjectConversation(project, "STAFF", "staff-b", "org-b"), false);
  assert.equal(canAccessProjectConversation(project, "ADMIN", "admin-a", ""), false);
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

test("delivery review only updates work that is awaiting review", () => {
  assert.deepEqual(getDeliveryReviewUpdate("IN_REVIEW", "APPROVED"), { ok: true, deliveryStatus: "APPROVED", taskStatus: "DONE" });
  assert.deepEqual(getDeliveryReviewUpdate("IN_REVIEW", "CHANGES_REQUESTED"), { ok: true, deliveryStatus: "CHANGES_REQUESTED", taskStatus: "IN_PROGRESS" });
  assert.deepEqual(getDeliveryReviewUpdate("NOT_SUBMITTED", "APPROVED"), { ok: false, error: "NOT_PENDING" });
});

test("client final review requires REVIEW state and all task deliveries approved", () => {
  assert.deepEqual(validateClientFinalReview("ACTIVE", ["APPROVED"]), { ok: false, error: "NOT_IN_REVIEW" });
  assert.deepEqual(validateClientFinalReview("REVIEW", []), { ok: false, error: "NO_TASKS" });
  assert.deepEqual(validateClientFinalReview("REVIEW", ["APPROVED", "IN_REVIEW"]), { ok: false, error: "DELIVERIES_NOT_APPROVED" });
  assert.deepEqual(validateClientFinalReview("REVIEW", ["APPROVED", "APPROVED"]), { ok: true });
});

test("creator earnings require an assigned task", () => {
  assert.equal(canRecordCreatorEarning(true), true);
  assert.equal(canRecordCreatorEarning(false), false);
});

test("creator earning split uses integer paise and bounded fee basis points", () => {
  assert.deepEqual(calculateCreatorEarning(10001, 1000), { platformFeePaise: 1000, creatorAmountPaise: 9001 });
  assert.deepEqual(calculateCreatorEarning(10000, 10000), { platformFeePaise: 10000, creatorAmountPaise: 0 });
  assert.equal(calculateCreatorEarning(0, 100), null);
  assert.equal(calculateCreatorEarning(1000, 10001), null);
  assert.equal(calculateCreatorEarning(1.5, 100), null);
});

test("creator earnings move only from pending to approved to paid", () => {
  assert.equal(canTransitionCreatorEarning("PENDING", "APPROVED"), true);
  assert.equal(canTransitionCreatorEarning("APPROVED", "PAID"), true);
  assert.equal(canTransitionCreatorEarning("PENDING", "PAID"), false);
  assert.equal(canTransitionCreatorEarning("APPROVED", "PENDING"), false);
  assert.equal(canTransitionCreatorEarning("PAID", "APPROVED"), false);
  assert.equal(canTransitionCreatorEarning("PAID", "PENDING"), false);
});

test("clients can only review content currently awaiting review", () => {
  assert.equal(canClientReviewContent("IN_REVIEW", "APPROVED"), true);
  assert.equal(canClientReviewContent("IN_REVIEW", "REJECTED"), true);
  assert.equal(canClientReviewContent("DRAFT", "APPROVED"), false);
  assert.equal(canClientReviewContent("PUBLISHED", "REJECTED"), false);
});

test("content must be approved and scheduled before publication", () => {
  assert.equal(validateContentTransition("DRAFT", "SCHEDULED", true), "APPROVE_BEFORE_SCHEDULING");
  assert.equal(validateContentTransition("APPROVED", "SCHEDULED", false), "SCHEDULE_DATE_REQUIRED");
  assert.equal(validateContentTransition("APPROVED", "SCHEDULED", true), null);
  assert.equal(validateContentTransition("APPROVED", "PUBLISHED", true), "APPROVE_AND_SCHEDULE_BEFORE_PUBLISH");
  assert.equal(validateContentTransition("SCHEDULED", "PUBLISHED", true), null);
});

test("only the configured platform owner can access unassigned public leads", () => {
  const previous = process.env.PLATFORM_ADMIN_USER_ID;
  process.env.PLATFORM_ADMIN_USER_ID = "platform-owner";
  assert.equal(canManageUnassignedPlatformLeads("platform-owner"), true);
  assert.equal(canManageUnassignedPlatformLeads("other-admin"), false);
  process.env.PLATFORM_ADMIN_USER_ID = "";
  assert.equal(canManageUnassignedPlatformLeads("platform-owner"), false);
  if (previous === undefined) delete process.env.PLATFORM_ADMIN_USER_ID;
  else process.env.PLATFORM_ADMIN_USER_ID = previous;
});
