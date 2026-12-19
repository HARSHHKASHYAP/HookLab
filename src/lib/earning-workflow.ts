export type CreatorEarningStatus = "PENDING" | "APPROVED" | "PAID";

export function canTransitionCreatorEarning(
  currentStatus: CreatorEarningStatus,
  nextStatus: CreatorEarningStatus
): boolean {
  if (currentStatus === nextStatus) return true;
  if (currentStatus === "PENDING") return nextStatus === "APPROVED";
  if (currentStatus === "APPROVED") return nextStatus === "PAID";
  return false;
}
