"use client";

import { useEffect, useEffectEvent, useReducer, useRef } from "react";
import { GROUPS, NEXT_CALL, type Approval } from "@/lib/data";
import { initialQueue, outcome, queueReducer, type Decision, type QueueState } from "@/lib/queue";
import { track } from "@/lib/track";
import { Detail } from "./Detail";
import { Row } from "./Row";

/** How long the list has to be on screen before it counts as seen. */
const VIEWED_AFTER_MS = 1000;
/** How long a flag has to be on screen before it counts as read. */
const FLAG_READ_AFTER_MS = 2000;
/** Ignores a second press this soon, so a double click can't approve the next item unread. */
const DOUBLE_PRESS_MS = 400;

/** Kept while the tab is open, so a visit to the dashboard doesn't lose progress. */
let saved: QueueState | null = null;

export function Queue() {
  const [state, dispatch] = useReducer(queueReducer, null, () => saved ?? initialQueue);
  const readFlags = useRef(new Set<string>());
  const lastDecisionAt = useRef(0);

  const { items, decisions, selectedId, skippedFields, history } = state;
  const selected = items.find((a) => a.id === selectedId) ?? null;
  const left = items.filter((a) => !decisions[a.id]).length;
  const lastIds = history.at(-1);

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

  const flagToRead = selected?.flag && !decisions[selected.id] ? selected.id : null;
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

  function decide(targets: readonly Approval[], decision: Decision) {
    const open = targets.filter((a) => !decisions[a.id]);
    const now = performance.now();
    if (open.length === 0 || now - lastDecisionAt.current < DOUBLE_PRESS_MS) return;
    if (decision === "approved" && open.some((a) => !canApprove(a))) return;
    lastDecisionAt.current = now;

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
        kind: a.kind,
        group: a.group,
        flagged: Boolean(a.flag),
        flagChecked: readFlags.current.has(a.id),
        edited: skipped.length > 0,
        bulk: open.length > 1,
      });
    }

    const isOpenPriority = (a: Approval) => a.group === "judgment" && !decisions[a.id];
    const before = items.filter(isOpenPriority);
    if (before.length > 0 && before.every((a) => open.includes(a))) void track("priority_cleared");

    dispatch({ type: "decide", ids: open.map((a) => a.id), decision });
  }

  function undo(ids: readonly string[]) {
    for (const id of ids) {
      const group = items.find((a) => a.id === id)?.group ?? null;
      void track("decision_undone", { id, group });
    }
    dispatch({ type: "undo", ids });
  }

  function canApprove(a: Approval) {
    return a.kind !== "crm" || (skippedFields[a.id]?.length ?? 0) < a.fields.length;
  }

  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.metaKey || event.ctrlKey || event.altKey || event.repeat) return;
    const target = event.target as HTMLElement;
    if (target.closest("textarea, select, [contenteditable], input:not([type=checkbox])")) return;

    const key = event.key.toLowerCase();
    if (key === "arrowdown" || key === "j") dispatch({ type: "move", by: 1 });
    else if (key === "arrowup" || key === "k") dispatch({ type: "move", by: -1 });
    else if (key === "a" && selected) decide([selected], "approved");
    else if (key === "s" && selected) decide([selected], "snoozed");
    else if (key === "r" && selected) decide([selected], "rejected");
    else if (key === "z" && lastIds) undo(lastIds);
    else return;
    event.preventDefault();
    // Row focus would otherwise stay behind on the previous approval.
    if (target.id.startsWith("row-")) target.blur();
  });
  useEffect(() => {
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const callItem = items.find((a) => a.id === NEXT_CALL.approvalId);
  const decision = selected ? decisions[selected.id] : undefined;

  return (
    <div className="lg:grid lg:h-[calc(100dvh-57px)] lg:grid-cols-[minmax(26rem,34rem)_minmax(0,1fr)]">
      <div className="pb-2 lg:overflow-y-auto">
        <header className="flex items-baseline justify-between gap-4 px-5 pt-3 pb-1">
          <h1 className="text-xl font-semibold tracking-[-0.012em]">
            {left === 0 ? "Nothing left to review" : `${left} to review`}
          </h1>
          <p className="text-sm text-muted">
            {callItem && !decisions[callItem.id] ? (
              <button
                type="button"
                onClick={() => dispatch({ type: "select", id: callItem.id })}
                className="font-medium text-accent underline decoration-accent/40 underline-offset-4 hover:decoration-accent"
              >
                Send the {NEXT_CALL.time} agenda first
              </button>
            ) : (
              `Next call at ${NEXT_CALL.time}`
            )}
          </p>
        </header>

        {GROUPS.map((group) => {
          const inGroup = items.filter((a) => a.group === group.id);
          const open = inGroup.filter((a) => !decisions[a.id]);
          return (
            <section key={group.id} aria-labelledby={`group-${group.id}`}>
              <div className="flex h-9 items-end justify-between gap-4 pr-4 pb-1 pl-5 text-sm">
                <h2 id={`group-${group.id}`} className="font-semibold">
                  {group.name}{" "}
                  <span className="font-normal text-muted tabular-nums">
                    {open.length === 0 ? "done" : open.length}
                  </span>
                </h2>
                {group.id === "routine" && open.length > 1 && (
                  <button
                    type="button"
                    onClick={() => decide(open, "approved")}
                    className="font-medium text-accent hover:underline hover:underline-offset-4"
                  >
                    Approve all {open.length}
                  </button>
                )}
              </div>
              <ol>
                {inGroup.map((approval) => (
                  <li key={approval.id}>
                    <Row
                      approval={approval}
                      decision={decisions[approval.id]}
                      selected={approval.id === selectedId}
                      onSelect={() => dispatch({ type: "select", id: approval.id })}
                    />
                  </li>
                ))}
              </ol>
            </section>
          );
        })}
      </div>

      <section aria-label="Open approval" className="flex min-h-0 flex-col bg-surface lg:border-l lg:border-line">
        <div key={selectedId} className="min-h-0 flex-1 lg:overflow-y-auto">
          {selected ? (
            <Detail
              approval={selected}
              locked={Boolean(decision)}
              skipped={skippedFields[selected.id] ?? []}
              onToggleField={(field) => dispatch({ type: "toggleField", id: selected.id, field })}
            />
          ) : (
            <Finished state={state} />
          )}
        </div>

        <div className="sticky bottom-0 flex min-h-16 flex-wrap items-center gap-x-6 gap-y-2 border-t border-line bg-surface px-6 py-3 sm:px-8">
          {selected && !decision && (
            <div className="flex items-center gap-2">
              <Action
                primary
                shortcut="A"
                disabled={!canApprove(selected)}
                onClick={() => decide([selected], "approved")}
              >
                {approveLabel(selected, skippedFields[selected.id]?.length ?? 0)}
              </Action>
              <Action shortcut="S" onClick={() => decide([selected], "snoozed")}>
                Snooze
              </Action>
              <Action shortcut="R" onClick={() => decide([selected], "rejected")}>
                Reject
              </Action>
            </div>
          )}
          {selected && decision && (
            <div className="flex items-center gap-4">
              <Action onClick={() => undo([selected.id])}>Undo</Action>
              <p className="text-sm">
                {outcome(selected, decision)}
                {decision === "snoozed" && " until tomorrow at 8:30"}
              </p>
            </div>
          )}
          <div className="ml-auto flex min-w-0 items-center gap-3 text-sm text-muted">
            <p role="status" className="truncate">
              {lastIds && !decision && lastAction(state, lastIds)}
            </p>
            {lastIds && !decision && (
              <Action shortcut="Z" onClick={() => undo(lastIds)}>
                Undo
              </Action>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

function approveLabel(approval: Approval, skipped: number) {
  if (approval.kind === "email") return "Send email";
  if (approval.kind === "slack") return "Post message";
  const total = approval.fields.length;
  if (skipped > 0) return `Update ${total - skipped} of ${total} fields`;
  return total === 1 ? "Update field" : `Update ${total} fields`;
}

function lastAction({ items, decisions }: QueueState, ids: readonly string[]) {
  if (ids.length > 1) return `Approved ${ids.length} routine items`;
  const approval = items.find((a) => a.id === ids[0]);
  return approval && `${outcome(approval, decisions[approval.id])}: ${approval.title}`;
}

function Action({
  children,
  shortcut,
  primary,
  disabled,
  onClick,
}: {
  children: React.ReactNode;
  shortcut?: string;
  primary?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      aria-keyshortcuts={shortcut}
      onClick={onClick}
      className={`flex h-9 shrink-0 items-center gap-2 rounded-md px-3 text-sm font-medium disabled:opacity-45 ${
        primary
          ? "bg-accent text-surface enabled:hover:opacity-90"
          : "border border-line text-ink enabled:hover:bg-page"
      }`}
    >
      {children}
      {shortcut && (
        <kbd aria-hidden className="font-sans text-xs font-normal opacity-70 pointer-coarse:hidden">
          {shortcut}
        </kbd>
      )}
    </button>
  );
}

function Finished({ state }: { state: QueueState }) {
  const count = (decision: Decision) =>
    Object.values(state.decisions).filter((d) => d === decision).length;
  const snoozed = count("snoozed");
  return (
    <div className="max-w-[42rem] px-6 pt-5 sm:px-8">
      <h2 className="text-xl font-semibold tracking-[-0.012em]">You’re done until {NEXT_CALL.time}</h2>
      <p className="mt-2 text-pretty">
        {count("approved")} approved, {snoozed} snoozed and {count("rejected")} rejected.
        {snoozed > 0 && " Snoozed items come back tomorrow at 8:30."}
      </p>
      <p className="mt-1 text-muted">Open any item in the list to check it or undo it.</p>
    </div>
  );
}
