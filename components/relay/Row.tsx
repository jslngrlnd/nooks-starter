import type { Approval, Kind } from "@/lib/data";
import { describe, type Outcome } from "@/lib/queue";
import { capitalize, formatWhen, missesDeadline } from "@/lib/time";

const KIND: Record<Kind, string> = { email: "Email", slack: "Slack", crm: "CRM" };

export function Row({
  approval,
  outcome,
  selected,
  onSelect,
}: {
  approval: Approval;
  outcome?: Outcome;
  selected: boolean;
  onSelect: () => void;
}) {
  const status = !outcome
    ? approval.due
    : outcome.when
      ? capitalize(formatWhen(outcome.when))
      : describe(approval, outcome);
  return (
    <button
      type="button"
      id={`row-${approval.id}`}
      aria-current={selected || undefined}
      onClick={onSelect}
      // Rows shrink on short windows so all 20 stay on one screen.
      className={`flex h-[clamp(1.875rem,calc((100dvh-13.5rem)/20),2.375rem)] w-full items-center gap-3 pr-4 pl-5 text-left text-sm -outline-offset-2 ${
        selected ? "bg-surface" : "hover:bg-line/50"
      }`}
    >
      <span className="w-9 shrink-0 text-muted">{KIND[approval.kind]}</span>
      <span className={`min-w-0 flex-1 truncate ${selected ? "font-semibold" : ""}`}>
        {approval.title}
      </span>
      {approval.flag && !outcome && (
        <span className="shrink-0 rounded-[2px] bg-mark px-1 text-xs leading-[1.125rem] text-mark-ink">
          Guess
        </span>
      )}
      {outcome?.when && missesDeadline(outcome.when, approval.dueInHours) && (
        <span className="shrink-0 text-danger">After it’s due</span>
      )}
      <span className="shrink-0 text-right text-muted">{status}</span>
    </button>
  );
}
