export type DeliveryReviewStatus = "APPROVED" | "CHANGES_REQUESTED";
export type TaskDeliveryStatus = "NOT_SUBMITTED" | "IN_REVIEW" | "APPROVED" | "CHANGES_REQUESTED";

export function getDeliveryReviewUpdate(
  currentStatus: TaskDeliveryStatus,
  decision: DeliveryReviewStatus
): { ok: true; deliveryStatus: DeliveryReviewStatus; taskStatus: "DONE" | "IN_PROGRESS" } | { ok: false; error: "NOT_PENDING" } {
  if (currentStatus !== "IN_REVIEW") return { ok: false, error: "NOT_PENDING" };
  return {
    ok: true,
    deliveryStatus: decision,
    taskStatus: decision === "APPROVED" ? "DONE" : "IN_PROGRESS"
  };
}

export function validateClientFinalReview(
  projectStatus: string,
  taskDeliveryStatuses: string[]
): { ok: true } | { ok: false; error: "NOT_IN_REVIEW" | "NO_TASKS" | "DELIVERIES_NOT_APPROVED" } {
  if (projectStatus !== "REVIEW") return { ok: false, error: "NOT_IN_REVIEW" };
  if (taskDeliveryStatuses.length === 0) return { ok: false, error: "NO_TASKS" };
  if (taskDeliveryStatuses.some(status => status !== "APPROVED")) {
    return { ok: false, error: "DELIVERIES_NOT_APPROVED" };
  }
  return { ok: true };
}

export function canRecordCreatorEarning(hasAssignedTask: boolean): boolean {
  return hasAssignedTask;
}

export function calculateCreatorEarning(
  grossAmountPaise: number,
  platformFeeBps: number
): { platformFeePaise: number; creatorAmountPaise: number } | null {
  if (!Number.isSafeInteger(grossAmountPaise) || grossAmountPaise < 1 || grossAmountPaise > 2_000_000_000) return null;
  if (!Number.isInteger(platformFeeBps) || platformFeeBps < 0 || platformFeeBps > 10_000) return null;
  const platformFeePaise = Math.round(grossAmountPaise * platformFeeBps / 10_000);
  return { platformFeePaise, creatorAmountPaise: grossAmountPaise - platformFeePaise };
}
