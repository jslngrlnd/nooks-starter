import type { Approval, Kind } from "@/lib/data";
import { outcome, type Decision } from "@/lib/queue";

export const KIND: Record<Kind, string> = { email: "Email", slack: "Slack", crm: "CRM" };

export function Row({
  approval,
  decision,
  selected,
  onSelect,
}: {
  approval: Approval;
  decision?: Decision;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      id={`row-${approval.id}`}
      aria-current={selected || undefined}
      onClick={onSelect}
      // Rows shrink on short windows so all 20 stay on one screen.
      className={`flex h-[clamp(1.875rem,calc((100dvh-13.5rem)/20),2.375rem)] w-full items-center gap-3 pr-4 pl-5 text-left text-sm -outline-offset-2 ${
        selected ? "bg-surface" : "hover:bg-line/50"
      } ${decision ? "text-muted" : ""}`}
    >
      <span className="w-9 shrink-0 text-muted">{KIND[approval.kind]}</span>
      <span
        className={`min-w-0 flex-1 truncate ${selected && !decision ? "font-semibold" : ""} ${
          decision ? "line-through decoration-axis" : ""
        }`}
      >
        {approval.title}
      </span>
      {approval.flag && !decision && (
        <span className="shrink-0 rounded-[2px] bg-mark px-1 text-xs leading-[1.125rem] text-mark-ink">
          Guess
        </span>
      )}
      <span className={`shrink-0 text-right ${decision ? "" : "text-muted"}`}>
        {decision ? outcome(approval, decision) : approval.due}
      </span>
    </button>
  );
}
