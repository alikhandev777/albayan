export const RFQ_STATUSES = [
  "SUBMITTED",
  "UNDER_REVIEW",
  "NEEDS_INFORMATION",
  "QUOTATION_PREPARED",
  "CONTACTED",
  "CLOSED_WON",
  "CLOSED_LOST",
  "CANCELLED",
] as const;
export type RfqStatus = (typeof RFQ_STATUSES)[number];

export const RFQ_TYPES = ["LAB_PRODUCTS", "FURNITURE_PROJECT", "COMBINED", "EQUIPMENT_SERVICE"] as const;
export type RfqType = (typeof RFQ_TYPES)[number];

/** Allowed forward moves. Anything else needs an explicit, audited override by a user holding rfqs.override_status. */
const TRANSITIONS: Record<RfqStatus, readonly RfqStatus[]> = {
  SUBMITTED: ["UNDER_REVIEW", "CANCELLED"],
  UNDER_REVIEW: ["NEEDS_INFORMATION", "QUOTATION_PREPARED", "CLOSED_LOST", "CANCELLED"],
  NEEDS_INFORMATION: ["UNDER_REVIEW", "CLOSED_LOST", "CANCELLED"],
  QUOTATION_PREPARED: ["CONTACTED", "NEEDS_INFORMATION", "CLOSED_LOST", "CANCELLED"],
  CONTACTED: ["CLOSED_WON", "CLOSED_LOST", "QUOTATION_PREPARED"],
  CLOSED_WON: [],
  CLOSED_LOST: [],
  CANCELLED: [],
};

export function allowedNextStatuses(from: RfqStatus): readonly RfqStatus[] {
  return TRANSITIONS[from];
}

export function canTransition(from: RfqStatus, to: RfqStatus): boolean {
  return TRANSITIONS[from].includes(to);
}

/** Reference format AB-RFQ-YYYY-NNNNNN; the year is the business (Asia/Riyadh) year. */
export function formatReference(year: number, sequence: number): string {
  return `AB-RFQ-${year}-${String(sequence).padStart(6, "0")}`;
}

export function businessYear(date: Date = new Date()): number {
  return Number(new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Riyadh", year: "numeric" }).format(date));
}
