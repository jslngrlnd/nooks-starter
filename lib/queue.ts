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

/** What happens if Maya says yes to a suggestion. */
export type Offer =
  | { type: "decide"; ids: readonly string[]; decision: Decision; when?: string }
  | { type: "say"; text: string; itemId: string }
  | { type: "add"; approval: Approval; when: string }
  | { type: "rule"; text: string };

export type Suggestion = {
  /** Each kind of suggestion is made once. */
  key: string;
  accept: string;
  decline: string;
  offer: Offer;
  answer?: "accepted" | "dismissed";
};

export type ChatMessage = {
  from: "maya" | "relay";
  text: string;
  /** The approval Maya was talking about. */
  aboutId?: string;
  /** Approvals to link to, under optional headings. */
  lists?: { name?: string; ids: readonly string[] }[];
  suggestion?: Suggestion;
  /** The approval Relay put in front of Maya, in the welcome conversation. */
  itemId?: string;
  /** Relay's question, shown next to the replies. */
  ask?: string;
  /** Relay asked whether to send that approval, so "yes" approves it. */
  ready?: boolean;
};

/** The welcome page, the conversation that starts from it, or the full inbox. */
export type Place = "welcome" | "talk" | "inbox";

export type Change = {
  id: string;
  /** The whole new draft, for emails and Slack. */
  text?: string;
  /** A new value, for CRM updates. */
  field?: { name: string; to: string };
  /** CRM fields to leave as they are. */
  skip?: readonly string[];
  /** The new words, underlined in the draft. */
  mark?: string;
};

export type QueueState = {
  place: Place;
  items: readonly Approval[];
  view: View;
  /** Where Maya was in each view. */
  selectedIds: Readonly<Partial<Record<View, string>>>;
  /** Anything without an outcome still needs review. */
  outcomes: Outcomes;
  /** CRM fields Maya unticked, by approval. */
  skippedFields: Readonly<Record<string, readonly string[]>>;
  /** The words changed in chat, by approval. Empty when the whole draft changed. */
  edits: Readonly<Record<string, string>>;
  /** Ticked in the list, so chat knows what "these" means. */
  checked: readonly string[];
  chat: readonly ChatMessage[];
  /** What Maya has told Relay to remember. */
  rules: readonly string[];
  /** The latest change, and everything it replaced. */
  last: { label: string; decidedIds: readonly string[]; before: Undoable } | null;
  order: number;
};

type Undoable = Pick<QueueState, "items" | "outcomes" | "skippedFields" | "edits">;

export type QueueAction =
  | { type: "go"; place: Place }
  | { type: "view"; view: View }
  | { type: "select"; id: string }
  | { type: "move"; by: 1 | -1 }
  | { type: "decide"; ids: readonly string[]; decision: Decision; when?: string }
  | { type: "undo" }
  | { type: "reopen"; id: string }
  | { type: "toggleField"; id: string; field: string }
  | { type: "check"; id: string }
  | { type: "clearChecked" }
  | { type: "edit"; changes: readonly Change[] }
  | { type: "add"; approval: Approval; when?: string }
  | { type: "say"; message: ChatMessage }
  | { type: "answer"; key: string; answer: "accepted" | "dismissed" }
  | { type: "addRule"; text: string }
  | { type: "removeRule"; text: string };

export const initialQueue: QueueState = {
  place: "welcome",
  items: APPROVALS,
  view: "review",
  selectedIds: {},
  outcomes: {},
  skippedFields: {},
  edits: {},
  checked: [],
  chat: [],
  rules: [],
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

/** The text that would go out. Null for CRM updates. */
export const draftOf = (a: Approval) =>
  a.kind === "email" ? a.body : a.kind === "slack" ? a.message : null;

/** True while the draft still contains what Relay guessed. */
export function hasOpenGuess(state: QueueState, a: Approval) {
  if (!a.flag) return false;
  const { quote } = a.flag;
  if (a.kind !== "crm") return draftOf(a)!.includes(quote);
  const skipped = state.skippedFields[a.id] ?? [];
  return a.fields.some((f) => f.to === quote && !skipped.includes(f.name));
}

function applyChange(a: Approval, { text, field }: Change): Approval {
  if (a.kind === "crm") {
    if (!field) return a;
    return { ...a, fields: a.fields.map((f) => (f.name === field.name ? { ...f, to: field.to } : f)) };
  }
  if (text === undefined) return a;
  return a.kind === "email" ? { ...a, body: text } : { ...a, message: text };
}

const undoable = ({ items, outcomes, skippedFields, edits }: QueueState): Undoable => ({
  items,
  outcomes,
  skippedFields,
  edits,
});

const select = (state: QueueState, id: string): QueueState => {
  const view = viewOf(state.outcomes[id]);
  return { ...state, view, selectedIds: { ...state.selectedIds, [view]: id } };
};

export function queueReducer(state: QueueState, action: QueueAction): QueueState {
  switch (action.type) {
    case "go":
      return { ...state, place: action.place };
    case "view":
      return { ...state, view: action.view, checked: [] };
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
      for (const id of action.ids) {
        outcomes[id] = { decision: action.decision, when: action.when, order };
      }
      const first = state.items.find((a) => a.id === action.ids[0])!;
      const label =
        action.ids.length > 1
          ? `${DECIDED[action.decision]} ${action.ids.length} items`
          : `${describe(first, outcomes[first.id]!)}: ${first.title}`;
      const next = {
        ...state,
        outcomes,
        order,
        checked: [],
        last: { label, decidedIds: action.ids, before: undoable(state) },
      };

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
      const restored = { ...state, ...state.last.before, last: null };
      const id = state.last.decidedIds[0];
      return id ? select(restored, id) : restored;
    }
    case "reopen": {
      const reopened = {
        ...state,
        outcomes: { ...state.outcomes, [action.id]: undefined },
        last: null,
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
    case "check":
      return {
        ...state,
        checked: state.checked.includes(action.id)
          ? state.checked.filter((id) => id !== action.id)
          : [...state.checked, action.id],
      };
    case "clearChecked":
      return { ...state, checked: [] };
    case "edit": {
      const skippedFields = { ...state.skippedFields };
      const edits = { ...state.edits };
      for (const change of action.changes) {
        edits[change.id] = change.mark ?? "";
        if (change.skip) skippedFields[change.id] = change.skip;
      }
      const first = state.items.find((a) => a.id === action.changes[0].id)!;
      return {
        ...state,
        items: state.items.map((a) => {
          const change = action.changes.find((c) => c.id === a.id);
          return change ? applyChange(a, change) : a;
        }),
        skippedFields,
        edits,
        last: { label: `Changed: ${first.title}`, decidedIds: [], before: undoable(state) },
      };
    }
    case "add": {
      const { approval, when } = action;
      const order = state.order + 1;
      const added: QueueState = {
        ...state,
        items: [...state.items, approval],
        order,
        last: { label: `Added: ${approval.title}`, decidedIds: [], before: undoable(state) },
      };
      return when
        ? { ...added, outcomes: { ...state.outcomes, [approval.id]: { decision: "snoozed", when, order } } }
        : select(added, approval.id);
    }
    case "say":
      return { ...state, chat: [...state.chat, action.message] };
    case "answer":
      return {
        ...state,
        chat: state.chat.map((m) =>
          m.suggestion?.key === action.key
            ? { ...m, suggestion: { ...m.suggestion, answer: action.answer } }
            : m,
        ),
      };
    case "addRule":
      return state.rules.includes(action.text)
        ? state
        : { ...state, rules: [...state.rules, action.text] };
    case "removeRule":
      return { ...state, rules: state.rules.filter((r) => r !== action.text) };
  }
}

const DECIDED: Record<Decision, string> = {
  approved: "Approved",
  scheduled: "Scheduled",
  snoozed: "Snoozed",
  rejected: "Rejected",
};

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
