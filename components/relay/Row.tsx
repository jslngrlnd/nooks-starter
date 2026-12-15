import type { Approval, Kind } from "@/lib/data";
import { describe, type Outcome } from "@/lib/queue";
import { capitalize, formatWhen, missesDeadline } from "@/lib/time";

const KIND: Record<Kind, string> = { email: "Email", slack: "Slack", crm: "CRM" };

export function Row({
  approval,
  outcome,
  guess,
  selected,
  checked,
  ticking,
  onSelect,
  onCheck,
}: {
  approval: Approval;
  outcome?: Outcome;
  /** The draft still contains something Relay guessed. */
  guess: boolean;
  selected: boolean;
  checked: boolean;
  /** Something in the list is ticked, so every row shows its checkbox. */
  ticking: boolean;
  onSelect: () => void;
  /** Missing where ticking makes no sense, such as in Done. */
  onCheck?: () => void;
}) {
  const status = !outcome
    ? approval.due
    : outcome.when
      ? capitalize(formatWhen(outcome.when))
      : describe(approval, outcome);
  return (
    <div
      // Rows shrink on short windows so all 20 stay on one screen.
      className={`flex h-[clamp(1.875rem,calc((100dvh-13.5rem)/20),2.375rem)] group/row items-center pl-5 text-sm ${
        selected ? "bg-surface" : "hover:bg-line/50"
      }`}
    >
      <span className="relative flex w-12 shrink-0 items-center text-muted">
        <span
          className={
            onCheck
              ? `group-focus-within/row:has-[+:focus-visible]:opacity-0 group-hover/row:opacity-0 ${ticking ? "opacity-0" : ""}`
              : ""
          }
        >
          {KIND[approval.kind]}
        </span>
        {onCheck && (
          <input
            type="checkbox"
            aria-label={`Tick: ${approval.title}`}
            checked={checked}
            onChange={onCheck}
            className={`absolute left-0 size-4 accent-accent group-hover/row:opacity-100 focus-visible:opacity-100 ${
              ticking ? "" : "opacity-0"
            }`}
          />
        )}
      </span>
      <button
        type="button"
        id={`row-${approval.id}`}
        aria-current={selected || undefined}
        onClick={onSelect}
        className="flex h-full min-w-0 flex-1 items-center gap-3 pr-4 text-left -outline-offset-2"
      >
      <span className={`min-w-0 flex-1 truncate ${selected ? "font-semibold" : ""}`}>
        {approval.title}
      </span>
      {guess && !outcome && (
        <span className="shrink-0 rounded-[2px] bg-mark px-1 text-xs leading-[1.125rem] text-mark-ink">
          Guess
        </span>
      )}
      {outcome?.when && missesDeadline(outcome.when, approval.dueInHours) && (
        <span className="shrink-0 text-danger">After it’s due</span>
      )}
      <span className="shrink-0 text-right text-muted">{status}</span>
      </button>
    </div>
  );
}
