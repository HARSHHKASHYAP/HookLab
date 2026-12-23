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
