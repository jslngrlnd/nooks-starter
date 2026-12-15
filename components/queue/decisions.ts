export const REJECT_REASONS = [
  { value: "wrong_fact", label: "Wrong fact" },
  { value: "wrong_tone", label: "Wrong tone" },
  { value: "bad_timing", label: "Bad timing" },
  { value: "wrong_person", label: "Wrong person" },
] as const;

export type RejectReason = (typeof REJECT_REASONS)[number]["value"];

export type Decision =
  | { status: "approved"; edited: boolean }
  | { status: "rejected"; reason: RejectReason };

export const reasonLabel = (value: RejectReason) =>
  REJECT_REASONS.find((r) => r.value === value)!.label;
