import { APPROVALS, type Approval } from "./data";

export type Decision = "approved" | "snoozed" | "rejected";

export type QueueState = {
  /** In display order. */
  items: readonly Approval[];
  /** The open approval. Null once everything is decided. */
  selectedId: string | null;
  decisions: Readonly<Record<string, Decision>>;
  /** CRM fields Maya unticked, by approval. */
  skippedFields: Readonly<Record<string, readonly string[]>>;
  /** Decisions made together are undone together. Newest last. */
  history: readonly (readonly string[])[];
};

export type QueueAction =
  | { type: "select"; id: string }
  | { type: "move"; by: 1 | -1 }
  | { type: "decide"; ids: readonly string[]; decision: Decision }
  | { type: "undo"; ids: readonly string[] }
  | { type: "toggleField"; id: string; field: string };

export const initialQueue: QueueState = {
  items: APPROVALS,
  selectedId: APPROVALS[0]?.id ?? null,
  decisions: {},
  skippedFields: {},
  history: [],
};

/** The next undecided approval after this one, going back to the top if needed. */
function nextOpen(state: QueueState, fromId: string | null) {
  const from = state.items.findIndex((a) => a.id === fromId);
  const after = [...state.items.slice(from + 1), ...state.items.slice(0, from + 1)];
  return after.find((a) => !state.decisions[a.id])?.id ?? null;
}

export function queueReducer(state: QueueState, action: QueueAction): QueueState {
  switch (action.type) {
    case "select":
      return { ...state, selectedId: action.id };
    case "move": {
      const from = state.items.findIndex((a) => a.id === state.selectedId);
      const to = Math.min(Math.max(from + action.by, 0), state.items.length - 1);
      return { ...state, selectedId: state.items[to]?.id ?? null };
    }
    case "decide": {
      const decisions = { ...state.decisions };
      for (const id of action.ids) decisions[id] = action.decision;
      const next = { ...state, decisions, history: [...state.history, action.ids] };
      const stillOpen = state.selectedId && !decisions[state.selectedId];
      return stillOpen ? next : { ...next, selectedId: nextOpen(next, state.selectedId) };
    }
    case "undo": {
      const decisions = { ...state.decisions };
      for (const id of action.ids) delete decisions[id];
      return {
        ...state,
        decisions,
        history: state.history
          .map((ids) => ids.filter((id) => !action.ids.includes(id)))
          .filter((ids) => ids.length > 0),
        selectedId: action.ids[0] ?? state.selectedId,
      };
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

/** What happened to a decided approval, in one word. */
export const outcome = (approval: Approval, decision: Decision) =>
  decision === "approved" ? DONE[approval.kind] : decision === "snoozed" ? "Snoozed" : "Rejected";
