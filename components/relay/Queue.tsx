"use client";

import { useCallback, useEffect, useEffectEvent, useReducer, useRef, useState } from "react";
import { NEXT_CALL, type Approval } from "@/lib/data";
import {
  describe,
  initialQueue,
  queueReducer,
  sections,
  selectedItem,
  viewOf,
  type Decision,
  type QueueState,
  type View,
} from "@/lib/queue";
import { SEND_TIMES, SNOOZE_TIMES } from "@/lib/time";
import { track } from "@/lib/track";
import { Action } from "./Action";
import { Detail } from "./Detail";
import { Row } from "./Row";
import { TimeMenu } from "./TimeMenu";

/** How long the list has to be on screen before it counts as seen. */
const VIEWED_AFTER_MS = 1000;
/** How long a flag has to be on screen before it counts as read. */
const FLAG_READ_AFTER_MS = 2000;
/** Ignores a second press this soon, so a double click can't approve the next item unread. */
const DOUBLE_PRESS_MS = 400;

const VIEWS: { id: View; name: string }[] = [
  { id: "review", name: "To review" },
  { id: "later", name: "Later" },
  { id: "done", name: "Done" },
];

/** Kept while the tab is open, so a visit to the dashboard doesn't lose progress. */
let saved: QueueState | null = null;

export function Queue() {
  const [state, dispatch] = useReducer(queueReducer, null, () => saved ?? initialQueue);
  const [menu, setMenu] = useState<"schedule" | "snooze" | null>(null);
  const readFlags = useRef(new Set<string>());
  const lastDecisionAt = useRef(0);

  const { items, view, outcomes, skippedFields, last } = state;
  const selected = selectedItem(state);
  const selectedId = selected?.id ?? null;
  const outcome = selected ? outcomes[selected.id] : undefined;

  useEffect(() => {
    saved = state;
  }, [state]);

  useEffect(() => {
    const timer = setTimeout(
      () => void track("queue_viewed", { count: initialQueue.items.length }),
      VIEWED_AFTER_MS,
    );
    return () => clearTimeout(timer);
  }, []);

  const flagToRead = selected?.flag && viewOf(outcome) !== "done" ? selected.id : null;
  useEffect(() => {
    if (!flagToRead) return;
    const timer = setTimeout(() => {
      if (readFlags.current.has(flagToRead)) return;
      readFlags.current.add(flagToRead);
      void track("flag_opened", { id: flagToRead });
    }, FLAG_READ_AFTER_MS);
    return () => clearTimeout(timer);
  }, [flagToRead]);

  useEffect(() => {
    if (selectedId) document.getElementById(`row-${selectedId}`)?.scrollIntoView({ block: "nearest" });
  }, [selectedId]);

  function decide(targets: readonly Approval[], decision: Decision, when?: string) {
    const open = targets.filter((a) => viewOf(outcomes[a.id]) !== "done");
    const now = performance.now();
    if (open.length === 0 || now - lastDecisionAt.current < DOUBLE_PRESS_MS) return;
    if (decision === "approved" && open.some((a) => !canApprove(a))) return;
    lastDecisionAt.current = now;
    setMenu(null);

    for (const a of open) {
      const skipped = skippedFields[a.id] ?? [];
      if (a.kind === "crm" && decision === "approved") {
        for (const { name } of a.fields) {
          void track("field_decided", { id: a.id, field: name, accepted: !skipped.includes(name) });
        }
      }
      void track("approval_decided", {
        id: a.id,
        intent: true,
        decision,
        when: when ?? null,
        from: view,
        kind: a.kind,
        group: a.group,
        flagged: Boolean(a.flag),
        flagChecked: readFlags.current.has(a.id),
        edited: skipped.length > 0,
        bulk: open.length > 1,
      });
    }

    const before = items.filter((a) => a.group === "judgment" && !outcomes[a.id]);
    if (before.length > 0 && before.every((a) => open.includes(a))) void track("priority_cleared");

    dispatch({ type: "decide", ids: open.map((a) => a.id), decision, when });
  }

  /** `reopened` is false when an undo puts the item back in Later, not in the queue. */
  function trackUndo(id: string, reopened: boolean) {
    const group = items.find((a) => a.id === id)?.group ?? null;
    void track("decision_undone", { id, group, reopened });
  }

  function undo() {
    if (!last) return;
    for (const id of last.ids) trackUndo(id, !last.previous[id]);
    setMenu(null);
    dispatch({ type: "undo" });
  }

  function reopen(id: string) {
    trackUndo(id, true);
    setMenu(null);
    dispatch({ type: "reopen", id });
  }

  function openView(next: View) {
    if (next === view) return;
    void track("view_opened", { view: next, count: counts[next] });
    setMenu(null);
    dispatch({ type: "view", view: next });
  }

  function select(id: string) {
    setMenu(null);
    dispatch({ type: "select", id });
  }

  function canApprove(a: Approval) {
    return a.kind !== "crm" || (skippedFields[a.id]?.length ?? 0) < a.fields.length;
  }

  const counts: Record<View, number> = { review: 0, later: 0, done: 0 };
  for (const a of items) counts[viewOf(outcomes[a.id])]++;

  const decidable = selected !== null && view !== "done";
  const canSchedule = decidable && selected.kind !== "crm";
  const canDefer = decidable && outcome?.decision !== "scheduled";

  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.metaKey || event.ctrlKey || event.altKey || event.repeat) return;
    const target = event.target as HTMLElement;
    if (
      target.closest(
        "[role=dialog], textarea, select, [contenteditable], input:not([type=checkbox])",
      )
    ) {
      return;
    }

    const key = event.key.toLowerCase();
    if (key === "arrowdown" || key === "j") dispatch({ type: "move", by: 1 });
    else if (key === "arrowup" || key === "k") dispatch({ type: "move", by: -1 });
    else if (key === "a" && decidable) decide([selected], "approved");
    else if (key === "l" && canSchedule) setMenu("schedule");
    else if (key === "s" && canDefer) setMenu("snooze");
    else if (key === "r" && canDefer) decide([selected], "rejected");
    else if (key === "z" && last) undo();
    else if (VIEWS[Number(key) - 1]) openView(VIEWS[Number(key) - 1].id);
    else return;
    event.preventDefault();
    // Row focus would otherwise stay behind on the previous approval.
    if (target.id.startsWith("row-")) target.blur();
  });
  useEffect(() => {
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const toggleSchedule = useCallback((open: boolean) => setMenu(open ? "schedule" : null), []);
  const toggleSnooze = useCallback((open: boolean) => setMenu(open ? "snooze" : null), []);

  const agendaWaiting = !outcomes[NEXT_CALL.approvalId];

  return (
    <div className="lg:grid lg:h-[calc(100dvh-57px)] lg:grid-cols-[minmax(26rem,34rem)_minmax(0,1fr)]">
      <div className="pb-2 lg:overflow-y-auto">
        <h1 className="sr-only">Approvals</h1>
        <div className="sticky top-0 z-[1] flex h-11 items-stretch justify-between gap-4 border-b border-line bg-page pr-4 pl-5 text-sm">
          <nav aria-label="Approval lists" className="flex gap-5">
            {VIEWS.map(({ id, name }) => (
              <button
                key={id}
                type="button"
                aria-current={view === id ? "true" : undefined}
                onClick={() => openView(id)}
                className={`-mb-px border-b-2 -outline-offset-2 ${
                  view === id
                    ? "border-ink font-semibold"
                    : "border-transparent text-muted hover:text-ink"
                }`}
              >
                {name} <span className="font-normal text-muted tabular-nums">{counts[id]}</span>
              </button>
            ))}
          </nav>
          <p className="self-center text-muted">
            {agendaWaiting ? (
              <button
                type="button"
                onClick={() => select(NEXT_CALL.approvalId)}
                className="font-medium text-accent underline decoration-accent/40 underline-offset-4 hover:decoration-accent"
              >
                Send the {NEXT_CALL.time} agenda first
              </button>
            ) : (
              `Next call at ${NEXT_CALL.time}`
            )}
          </p>
        </div>

        {counts[view] === 0 && <p className="px-5 pt-4 text-sm text-pretty text-muted">{EMPTY[view]}</p>}

        {sections(state).map((section) => (
          <section key={section.id} aria-labelledby={`section-${section.id}`}>
            <div className="flex h-9 items-end justify-between gap-4 pr-4 pb-1 pl-5 text-sm">
              <h2 id={`section-${section.id}`} className="font-semibold">
                {section.name}{" "}
                <span className="font-normal text-muted tabular-nums">{section.items.length}</span>
              </h2>
              {section.id === "routine" && section.items.length > 1 && (
                <button
                  type="button"
                  onClick={() => decide(section.items, "approved")}
                  className="font-medium text-accent hover:underline hover:underline-offset-4"
                >
                  Approve all {section.items.length}
                </button>
              )}
            </div>
            <ol>
              {section.items.map((approval) => (
                <li key={approval.id}>
                  <Row
                    approval={approval}
                    outcome={outcomes[approval.id]}
                    selected={approval.id === selectedId}
                    onSelect={() => select(approval.id)}
                  />
                </li>
              ))}
            </ol>
          </section>
        ))}
      </div>

      <section aria-label="Open approval" className="flex min-h-0 flex-col bg-surface lg:border-l lg:border-line">
        <div key={selectedId} className="min-h-0 flex-1 lg:overflow-y-auto">
          {selected && (
            <Detail
              approval={selected}
              outcome={outcome}
              skipped={skippedFields[selected.id] ?? []}
              onReopen={() => reopen(selected.id)}
              onToggleField={(field) => dispatch({ type: "toggleField", id: selected.id, field })}
            />
          )}
          {!selected && view === "review" && (
            <Finished later={counts.later} done={counts.done} onOpen={openView} />
          )}
        </div>

        <div className="sticky bottom-0 flex min-h-16 flex-wrap items-center gap-x-6 gap-y-2 border-t lg:flex-nowrap border-line bg-surface px-6 py-3 sm:px-8">
          {decidable && (
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <Action
                primary
                shortcut="A"
                disabled={!canApprove(selected)}
                onClick={() => decide([selected], "approved")}
              >
                {approveLabel(
                  selected,
                  skippedFields[selected.id]?.length ?? 0,
                  outcome?.decision === "scheduled",
                )}
              </Action>
              {canSchedule && (
                <TimeMenu
                  label={outcome?.decision === "scheduled" ? "Change time" : "Send later"}
                  shortcut="L"
                  times={SEND_TIMES}
                  dueInHours={selected.dueInHours}
                  open={menu === "schedule"}
                  onOpenChange={toggleSchedule}
                  onPick={(when) => decide([selected], "scheduled", when)}
                />
              )}
              {canDefer && (
                <>
                  <TimeMenu
                    label="Snooze"
                    shortcut="S"
                    times={SNOOZE_TIMES}
                    dueInHours={selected.dueInHours}
                    open={menu === "snooze"}
                    onOpenChange={toggleSnooze}
                    onPick={(when) => decide([selected], "snoozed", when)}
                  />
                  <Action shortcut="R" onClick={() => decide([selected], "rejected")}>
                    Reject
                  </Action>
                </>
              )}
            </div>
          )}
          <div className="ml-auto flex min-w-0 items-center gap-3 text-sm text-muted">
            <p role="status" className="truncate">
              {last && lastAction(state, last.ids)}
            </p>
            {last && (
              <Action shortcut="Z" onClick={undo}>
                Undo
              </Action>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

const EMPTY: Record<View, string> = {
  review: "Nothing left to review.",
  later: "Nothing waiting. Approvals you snooze or schedule show up here.",
  done: "Nothing decided yet. Approvals you send, update or reject show up here.",
};

function approveLabel(approval: Approval, skipped: number, scheduled: boolean) {
  if (approval.kind === "email") return scheduled ? "Send now" : "Send email";
  if (approval.kind === "slack") return scheduled ? "Post now" : "Post message";
  const total = approval.fields.length;
  if (skipped > 0) return `Update ${total - skipped} of ${total} fields`;
  return total === 1 ? "Update field" : `Update ${total} fields`;
}

function lastAction({ items, outcomes }: QueueState, ids: readonly string[]) {
  if (ids.length > 1) return `Approved ${ids.length} routine items`;
  const approval = items.find((a) => a.id === ids[0]);
  const outcome = outcomes[ids[0]];
  return approval && outcome && `${describe(approval, outcome)}: ${approval.title}`;
}

function Finished({
  later,
  done,
  onOpen,
}: {
  later: number;
  done: number;
  onOpen: (view: View) => void;
}) {
  return (
    <div className="max-w-[42rem] px-6 pt-5 sm:px-8">
      <h2 className="text-xl font-semibold tracking-[-0.012em]">You’re done until {NEXT_CALL.time}</h2>
      <p className="mt-2 text-pretty">
        {done} done{later > 0 && `, and ${later} waiting for later`}.
      </p>
      <div className="mt-4 flex gap-2">
        {later > 0 && <Action onClick={() => onOpen("later")}>See what’s waiting</Action>}
        {done > 0 && <Action onClick={() => onOpen("done")}>See what’s done</Action>}
      </div>
    </div>
  );
}
