export type PaymentDecision =
  | { ok: false; error: "DRAFT" | "OVERPAYMENT" | "INVALID_BALANCE" }
  | { ok: true; amountPaidPaise: number; status: "PARTIALLY_PAID" | "PAID" };

export function calculateInvoicePayment(
  invoiceAmountPaise: number,
  alreadyPaidPaise: number,
  incomingPaise: number,
  isDraft: boolean
): PaymentDecision {
  if (isDraft) return { ok: false, error: "DRAFT" };
  if (!Number.isSafeInteger(invoiceAmountPaise) || !Number.isSafeInteger(alreadyPaidPaise) ||
      !Number.isSafeInteger(incomingPaise) || invoiceAmountPaise <= 0 || alreadyPaidPaise < 0 || incomingPaise <= 0 ||
      alreadyPaidPaise > invoiceAmountPaise) return { ok: false, error: "INVALID_BALANCE" };
  if (incomingPaise > invoiceAmountPaise - alreadyPaidPaise) return { ok: false, error: "OVERPAYMENT" };
  const amountPaidPaise = alreadyPaidPaise + incomingPaise;
  return { ok: true, amountPaidPaise, status: amountPaidPaise === invoiceAmountPaise ? "PAID" : "PARTIALLY_PAID" };
}
