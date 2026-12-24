export type ContentReviewDecision = "APPROVED" | "REJECTED";

export function canClientReviewContent(currentStatus: string, nextStatus: string): boolean {
  return currentStatus === "IN_REVIEW" && (nextStatus === "APPROVED" || nextStatus === "REJECTED");
}

export function validateContentTransition(
  currentStatus: string,
  nextStatus: string,
  hasScheduledAt: boolean
): "APPROVE_BEFORE_SCHEDULING" | "SCHEDULE_DATE_REQUIRED" | "APPROVE_AND_SCHEDULE_BEFORE_PUBLISH" | null {
  if (currentStatus === nextStatus) return null;
  if (nextStatus === "SCHEDULED") {
    if (currentStatus !== "APPROVED") return "APPROVE_BEFORE_SCHEDULING";
    if (!hasScheduledAt) return "SCHEDULE_DATE_REQUIRED";
  }
  if (nextStatus === "PUBLISHED" && currentStatus !== "SCHEDULED") {
    return "APPROVE_AND_SCHEDULE_BEFORE_PUBLISH";
  }
  return null;
}


export function hasFutureSchedule(scheduledAt: Date | null | undefined, now: Date = new Date()): boolean {
  return scheduledAt instanceof Date && Number.isFinite(scheduledAt.getTime()) && scheduledAt.getTime() > now.getTime();
}
