import { APPROVALS, GROUPS, type Approval } from "./data";
import { formatWhen } from "./time";

export type Decision = "approved" | "scheduled" | "snoozed" | "rejected";
export type View = "review" | "later" | "done";

export type Outcome = {
  decision: Decision;
  /** When it sends, or comes back. Only for scheduled and snoozed. */
  when?: string;
  /** Counts up with each decision, so Done can show the newest first. */
  order: number;
};

type Outcomes = Readonly<Record<string, Outcome | undefined>>;

export type QueueState = {
  items: readonly Approval[];
  view: View;
  /** Where Maya was in each view. */
  selectedIds: Readonly<Partial<Record<View, string>>>;
  /** Anything without an outcome still needs review. */
  outcomes: Outcomes;
  /** CRM fields Maya unticked, by approval. */
  skippedFields: Readonly<Record<string, readonly string[]>>;
  /** The latest decision, and what it replaced. */
  last: { ids: readonly string[]; previous: Outcomes } | null;
  order: number;
};

export type QueueAction =
  | { type: "view"; view: View }
  | { type: "select"; id: string }
  | { type: "move"; by: 1 | -1 }
  | { type: "decide"; ids: readonly string[]; decision: Decision; when?: string }
  | { type: "undo" }
  | { type: "reopen"; id: string }
  | { type: "toggleField"; id: string; field: string };

export const initialQueue: QueueState = {
  items: APPROVALS,
  view: "review",
  selectedIds: {},
  outcomes: {},
  skippedFields: {},
  last: null,
  order: 0,
};

export function viewOf(outcome: Outcome | undefined): View {
  if (!outcome) return "review";
  return outcome.decision === "snoozed" || outcome.decision === "scheduled" ? "later" : "done";
}

export type Section = { id: string; name: string; items: Approval[] };

/** A view's items in display order. Empty sections are left out. */
export function sections(state: QueueState, view: View = state.view): Section[] {
  const { items, outcomes } = state;
  const inView = items.filter((a) => viewOf(outcomes[a.id]) === view);
  const decided = (...decisions: Decision[]) =>
    inView.filter((a) => decisions.includes(outcomes[a.id]!.decision));
  const bySoonest = (a: Approval, b: Approval) =>
    outcomes[a.id]!.when!.localeCompare(outcomes[b.id]!.when!);
  const byNewest = (a: Approval, b: Approval) => outcomes[b.id]!.order - outcomes[a.id]!.order;

  const all: Section[] =
    view === "review"
      ? GROUPS.map((g) => ({ ...g, items: inView.filter((a) => a.group === g.id) }))
      : view === "later"
        ? [
            { id: "scheduled", name: "Scheduled to send", items: decided("scheduled").sort(bySoonest) },
            { id: "snoozed", name: "Snoozed", items: decided("snoozed").sort(bySoonest) },
          ]
        : [
            { id: "approved", name: "Approved", items: decided("approved").sort(byNewest) },
            { id: "rejected", name: "Rejected", items: decided("rejected").sort(byNewest) },
          ];
  return all.filter((s) => s.items.length > 0);
}

const visible = (state: QueueState) => sections(state).flatMap((s) => s.items);

/** The open approval. Falls back to the first one in the view. */
export function selectedItem(state: QueueState): Approval | null {
  const items = visible(state);
  return items.find((a) => a.id === state.selectedIds[state.view]) ?? items[0] ?? null;
}

const select = (state: QueueState, id: string): QueueState => {
  const view = viewOf(state.outcomes[id]);
  return { ...state, view, selectedIds: { ...state.selectedIds, [view]: id } };
};

export function queueReducer(state: QueueState, action: QueueAction): QueueState {
  switch (action.type) {
    case "view":
      return { ...state, view: action.view };
    case "select":
      return select(state, action.id);
    case "move": {
      const items = visible(state);
      const from = items.findIndex((a) => a.id === selectedItem(state)?.id);
      const to = items[Math.min(Math.max(from + action.by, 0), items.length - 1)];
      return to ? select(state, to.id) : state;
    }
    case "decide": {
      const order = state.order + 1;
      const outcomes = { ...state.outcomes };
      const previous: Record<string, Outcome | undefined> = {};
      for (const id of action.ids) {
        previous[id] = outcomes[id];
        outcomes[id] = { decision: action.decision, when: action.when, order };
      }
      const next = { ...state, outcomes, order, last: { ids: action.ids, previous } };

      // Open the next item that's still in this view, going back to the top if needed.
      const before = visible(state);
      const from = before.findIndex((a) => a.id === selectedItem(state)?.id);
      const candidates = [...before.slice(from), ...before.slice(0, Math.max(from, 0))];
      const following = candidates.find((a) => viewOf(outcomes[a.id]) === state.view);
      return {
        ...next,
        selectedIds: { ...state.selectedIds, [state.view]: following?.id },
      };
    }
    case "undo": {
      if (!state.last) return state;
      const restored = {
        ...state,
        outcomes: { ...state.outcomes, ...state.last.previous },
        last: null,
      };
      return select(restored, state.last.ids[0]);
    }
    case "reopen": {
      const reopened = {
        ...state,
        outcomes: { ...state.outcomes, [action.id]: undefined },
        last: state.last?.ids.includes(action.id) ? null : state.last,
      };
      return select(reopened, action.id);
    }
    case "toggleField": {
      const skipped = state.skippedFields[action.id] ?? [];
      return {
        ...state,
        skippedFields: {
          ...state.skippedFields,
          [action.id]: skipped.includes(action.field)
            ? skipped.filter((f) => f !== action.field)
            : [...skipped, action.field],
        },
      };
    }
  }
}

const DONE = { email: "Sent", slack: "Posted", crm: "Updated" } as const;

/** What happened to a decided approval, such as "Sent" or "Snoozed until tomorrow at 8:30 am". */
export function describe(approval: Approval, { decision, when }: Outcome) {
  if (decision === "approved") return DONE[approval.kind];
  if (decision === "rejected") return "Rejected";
  return `${decision === "scheduled" ? "Scheduled for" : "Snoozed until"} ${formatWhen(when!)}`;
}

/** A sent message can't be taken back later. Everything else can return to the queue. */
export const canReopen = (approval: Approval, outcome: Outcome) =>
  outcome.decision !== "approved" || approval.kind === "crm";
