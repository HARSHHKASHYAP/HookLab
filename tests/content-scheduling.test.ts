import test from "node:test";
import assert from "node:assert/strict";
import { hasFutureSchedule } from "../src/lib/content-workflow";

test("social content scheduling requires a valid future date", () => {
  const now = new Date("2026-12-23T12:00:00.000Z");
  assert.equal(hasFutureSchedule(new Date("2026-12-23T12:00:01.000Z"), now), true);
  assert.equal(hasFutureSchedule(new Date("2026-12-23T12:00:00.000Z"), now), false);
  assert.equal(hasFutureSchedule(new Date("2026-12-23T11:59:59.000Z"), now), false);
  assert.equal(hasFutureSchedule(null, now), false);
  assert.equal(hasFutureSchedule(undefined, now), false);
  assert.equal(hasFutureSchedule(new Date("invalid"), now), false);
});

test("content workflow requires approval and a future date before scheduling", () => {
  const { validateContentTransition, canClientReviewContent } = require("../src/lib/content-workflow") as typeof import("../src/lib/content-workflow");
  assert.equal(validateContentTransition("DRAFT", "SCHEDULED", true), "APPROVE_BEFORE_SCHEDULING");
  assert.equal(validateContentTransition("APPROVED", "SCHEDULED", false), "SCHEDULE_DATE_REQUIRED");
  assert.equal(validateContentTransition("APPROVED", "SCHEDULED", true), null);
  assert.equal(validateContentTransition("APPROVED", "PUBLISHED", true), "APPROVE_AND_SCHEDULE_BEFORE_PUBLISH");
  assert.equal(validateContentTransition("SCHEDULED", "PUBLISHED", true), null);
  assert.equal(canClientReviewContent("IN_REVIEW", "APPROVED"), true);
  assert.equal(canClientReviewContent("IN_REVIEW", "REJECTED"), true);
  assert.equal(canClientReviewContent("DRAFT", "APPROVED"), false);
});
