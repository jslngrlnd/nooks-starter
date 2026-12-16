"use client";

import { useCallback, useEffect, useEffectEvent, useReducer, useRef, useState } from "react";
import { answer, planDay, quickRequests, ruleSaved, suggestNext } from "@/lib/assistant";
import { introduce, onTheTable, respond } from "@/lib/briefing";
import { NEXT_CALL, type Approval } from "@/lib/data";
import {
  hasOpenGuess,
  initialQueue,
  queueReducer,
  sections,
  selectedItem,
  viewOf,
  type ChatMessage,
  type Decision,
  type QueueAction,
  type QueueState,
  type Suggestion,
  type View,
} from "@/lib/queue";
import { SEND_TIMES, SNOOZE_TIMES } from "@/lib/time";
import { track } from "@/lib/track";
import { Action } from "./Action";
import type { Via } from "./AskBox";
import { Chat } from "./Chat";
import { Detail } from "./Detail";
import { Home } from "./Home";
import { Row } from "./Row";
import { TimeMenu } from "./TimeMenu";

/** How long the welcome has to be on screen before it counts as seen. */
const VIEWED_AFTER_MS = 1000;
/** How long a flag has to be on screen before it counts as read. */
const FLAG_READ_AFTER_MS = 2000;
/** Ignores a second press this soon, so a double click can't approve the next item unread. */
const DOUBLE_PRESS_MS = 400;
/** A short pause, so a reply reads as an answer. */
const REPLY_AFTER_MS = 600;

const VIEWS: { id: View; name: string }[] = [
  { id: "review", name: "To review" },
  { id: "later", name: "Later" },
  { id: "done", name: "Done" },
];

type Pending = {
  text: string;
  aboutId: string | null;
  via: Via;
  /** The question Maya is answering, in the welcome conversation. */
  asked: Suggestion | null;
};

/** Kept while the tab is open, so a visit to the dashboard doesn't lose progress. */
let saved: QueueState | null = null;

const start = (): QueueState =>
  saved ?? { ...initialQueue, chat: [{ from: "relay", ...planDay(initialQueue) }] };

export function Queue() {
  const [state, dispatch] = useReducer(queueReducer, null, start);
  const [menu, setMenu] = useState<"schedule" | "snooze" | null>(null);
  /** A message waiting for its reply. */
  const [pending, setPending] = useState<Pending | null>(null);
  /** In the inbox, chat stays out of the way until Maya asks for it. */
  const [chatOpen, setChatOpen] = useState(false);
  const readFlags = useRef(new Set<string>());
  const justPressed = useRef(false);

  const { items, place, view, outcomes, skippedFields, last } = state;
  const selected = selectedItem(state);
  const selectedId = selected?.id ?? null;
  const inInbox = place === "inbox";
  /** The approval in front of Maya, in the inbox or in the conversation. */
  const inFront = inInbox ? selected : place === "talk" ? onTheTable(state) : null;
  const outcome = selected ? outcomes[selected.id] : undefined;

  useEffect(() => {
    saved = state;
  }, [state]);

  const onViewed = useEffectEvent(() => {
    void track("welcome_viewed", { count: items.filter((a) => !outcomes[a.id]).length });
    const opening = state.chat[0]?.suggestion;
    if (state.chat.length === 1 && opening) void track("suggestion_shown", { key: opening.key });
  });
  useEffect(() => {
    const timer = setTimeout(() => onViewed(), VIEWED_AFTER_MS);
    return () => clearTimeout(timer);
  }, []);

  const flagToRead =
    inFront && !(pending && !inInbox) && hasOpenGuess(state, inFront) && viewOf(outcomes[inFront.id]) !== "done"
      ? inFront.id
      : null;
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
    if (inInbox && selectedId) document.getElementById(`row-${selectedId}`)?.scrollIntoView({ block: "nearest" });
  }, [inInbox, selectedId]);

  function say(message: Omit<ChatMessage, "from">) {
    if (message.suggestion) void track("suggestion_shown", { key: message.suggestion.key });
    dispatch({ type: "say", message: { from: "relay", ...message } });
  }

  /** Makes a change, then offers a next step if there's a useful one. */
  function perform(action: QueueAction) {
    dispatch(action);
    const next = suggestNext(queueReducer(state, action), action);
    if (next) say(next);
  }

  /** A button press. Ignored if it follows the last one too quickly. */
  function press(targets: readonly Approval[], decision: Decision, when?: string) {
    if (justPressed.current) return;
    justPressed.current = true;
    setTimeout(() => (justPressed.current = false), DOUBLE_PRESS_MS);
    decide(targets, decision, when);
  }

  function decide(targets: readonly Approval[], decision: Decision, when?: string, via: Via = "click") {
    const open = targets.filter((a) => viewOf(outcomes[a.id]) !== "done");
    if (open.length === 0) return;
    if (decision === "approved" && open.some((a) => !canApprove(a))) return;
    setMenu(null);
    trackDecision(open, decision, when, via);
    perform({ type: "decide", ids: open.map((a) => a.id), decision, when });
  }

  function trackDecision(open: readonly Approval[], decision: Decision, when: string | undefined, via: Via) {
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
        place: inInbox ? "inbox" : "welcome",
        via,
        from: view,
        kind: a.kind,
        group: a.group,
        flagged: hasOpenGuess(state, a),
        flagChecked: readFlags.current.has(a.id),
        edited: skipped.length > 0 || a.id in state.edits,
        bulk: open.length > 1,
      });
    }

    const before = items.filter((a) => a.group === "judgment" && !outcomes[a.id]);
    if (before.length > 0 && before.every((a) => open.includes(a))) void track("priority_cleared");
  }

  /** `reopened` is false when an undo puts the item back in Later, not in the queue. */
  function trackUndo(id: string, reopened: boolean) {
    const group = items.find((a) => a.id === id)?.group ?? null;
    void track("decision_undone", { id, group, reopened });
  }

  function trackLastUndo() {
    for (const id of last?.decidedIds ?? []) trackUndo(id, !last!.before.outcomes[id]);
  }

  function undo() {
    if (!last) return;
    trackLastUndo();
    setMenu(null);
    dispatch({ type: "undo" });
  }

  function reopen(id: string) {
    trackUndo(id, true);
    setMenu(null);
    dispatch({ type: "reopen", id });
  }

  function send(text: string, aboutId: string | null, via: Via = "typed", asked: Suggestion | null = null) {
    if (pending) return;
    if (inInbox) setChatOpen(true);
    void track("chat_message_sent", { about: aboutId, place: inInbox ? "inbox" : "welcome", via });
    dispatch({ type: "say", message: { from: "maya", text, aboutId: aboutId ?? undefined } });
    setPending({ text, aboutId, via, asked });
  }

  /** A reply in the welcome conversation. The welcome page has its own offer to answer. */
  function reply(text: string, via: Via, offer?: Suggestion) {
    if (pending) return;
    const latest = state.chat.findLast((m) => m.from === "relay")?.suggestion;
    const open = place === "talk" && latest && !latest.answer ? latest : null;
    const waiting = place === "welcome" ? (planDay(state).suggestion ?? null) : null;
    send(text, inFront?.id ?? null, via, offer ?? open ?? waiting);
    dispatch({ type: "go", place: "talk" });
  }

  /** Puts one approval in front of Maya, from a summary or a list. */
  function talkAbout(id: string) {
    const item = items.find((a) => a.id === id);
    if (!item || pending) return;
    say(introduce(state, item));
    dispatch({ type: "go", place: "talk" });
  }

  function openInbox() {
    void track("view_all_opened", { count: counts.review });
    if (inFront) dispatch({ type: "select", id: inFront.id });
    else dispatch({ type: "view", view: counts.review > 0 ? "review" : "done" });
    dispatch({ type: "go", place: "inbox" });
  }

  /** The next turn of the welcome conversation. */
  function converse({ text, aboutId, via, asked }: Pending) {
    const item = items.find((a) => a.id === aboutId) ?? null;
    const { message, action, answered } = respond(text, { state, item, asked });
    if (answered) {
      const { key } = answered.suggestion;
      void track(answered.accepted ? "suggestion_accepted" : "suggestion_dismissed", { key });
      dispatch({ type: "answer", key, answer: answered.accepted ? "accepted" : "dismissed" });
    }
    if (action) {
      void track("chat_command_applied", { command: action.type });
      if (action.type === "decide") {
        trackDecision(items.filter((a) => action.ids.includes(a.id)), action.decision, action.when, via);
      } else if (action.type === "undo") trackLastUndo();
      else if (action.type === "addRule") void track("rule_saved");
      else if (action.type === "edit") {
        for (const { id } of action.changes) void track("draft_edited", { id, via });
      }
      dispatch(action);
    }
    say(message);
  }

  const onReply = useEffectEvent(() => {
    if (!pending) return;
    setPending(null);
    if (!inInbox) return converse(pending);
    const item = items.find((a) => a.id === pending.aboutId) ?? null;
    const { message, action } = answer(pending.text, { state, item });
    say(message);
    if (!action) return;

    void track("chat_command_applied", { command: action.type });
    if (action.type === "decide") {
      decide(items.filter((a) => action.ids.includes(a.id)), action.decision, action.when, pending.via);
    } else if (action.type === "undo") {
      undo();
    } else {
      if (action.type === "addRule") void track("rule_saved");
      if (action.type === "edit") {
        for (const { id } of action.changes) void track("draft_edited", { id, via: "chat" });
      }
      perform(action);
    }
  });
  useEffect(() => {
    if (!pending) return;
    const timer = setTimeout(() => onReply(), REPLY_AFTER_MS);
    return () => clearTimeout(timer);
  }, [pending]);

  function answerSuggestion({ key, offer }: Suggestion, accepted: boolean) {
    void track(accepted ? "suggestion_accepted" : "suggestion_dismissed", { key });
    dispatch({ type: "answer", key, answer: accepted ? "accepted" : "dismissed" });
    if (!accepted) return;
    if (offer.type === "decide") {
      decide(
        items.filter((a) => offer.ids.includes(a.id) && !outcomes[a.id]),
        offer.decision,
        offer.when,
      );
    } else if (offer.type === "say") {
      dispatch({ type: "select", id: offer.itemId });
      send(offer.text, offer.itemId);
    } else if (offer.type === "add") {
      dispatch({ type: "add", approval: offer.approval, when: offer.when });
      say({ text: "It’s in Later. You’ll see it Thursday at 9:00 am, and nothing goes out without you." });
    } else {
      void track("rule_saved");
      dispatch({ type: "addRule", text: offer.text });
      say(ruleSaved(state, offer.text));
    }
  }

  function openChat() {
    if (!showChat) void track("chat_opened");
    setChatOpen(true);
    // The chat has to be on the page before it can take focus.
    requestAnimationFrame(() => document.getElementById("chat-input")?.focus());
  }

  function closeChat() {
    setChatOpen(false);
    dispatch({ type: "clearChecked" });
  }

  function removeRule(text: string) {
    void track("rule_removed");
    dispatch({ type: "removeRule", text });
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

  /** Ticked rows are there to be talked about, so ticking opens the chat too. */
  const showChat = chatOpen || state.checked.length > 0;
  const lastMessage = state.chat.at(-1);
  const hasSuggestion = state.chat.length > 1 && lastMessage?.suggestion && !lastMessage.suggestion.answer;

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

    if (!inInbox) {
      // Typing anywhere starts a reply. Shortcuts that decide only work in the inbox.
      if (event.key.length === 1 && event.key !== " ") document.getElementById("ask")?.focus();
      return;
    }

    const key = event.key.toLowerCase();
    if (key === "arrowdown" || key === "j") dispatch({ type: "move", by: 1 });
    else if (key === "arrowup" || key === "k") dispatch({ type: "move", by: -1 });
    else if (key === "a" && decidable) press([selected], "approved");
    else if (key === "l" && canSchedule) setMenu("schedule");
    else if (key === "s" && canDefer) setMenu("snooze");
    else if (key === "r" && canDefer) press([selected], "rejected");
    else if (key === "x" && decidable) dispatch({ type: "check", id: selected.id });
    else if (key === "c") openChat();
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

  if (!inInbox) {
    return (
      <Home
        state={state}
        item={inFront}
        thinking={pending !== null}
        requests={inFront ? quickRequests(state, inFront) : []}
        onReply={reply}
        onOpen={talkAbout}
        onViewAll={openInbox}
        onToggleField={(id, field) => dispatch({ type: "toggleField", id, field })}
        onSummary={() => dispatch({ type: "go", place: "welcome" })}
      />
    );
  }

  return (
    <>
      <div className="flex h-12 items-center justify-between border-y border-line bg-surface px-5 text-sm font-medium">
        <button
          type="button"
          onClick={() => {
            dispatch({ type: "clearChecked" });
            dispatch({ type: "go", place: "welcome" });
          }}
          className="text-accent hover:underline hover:underline-offset-4"
        >
          Back to today
        </button>
        <button
          type="button"
          aria-expanded={showChat}
          aria-keyshortcuts="C"
          onClick={() => (showChat ? closeChat() : openChat())}
          className={`min-h-8 rounded-full px-3.5 ${
            showChat ? "text-muted hover:text-ink" : "bg-accent-soft text-accent hover:bg-accent hover:text-surface"
          }`}
        >
          {showChat ? "Close chat" : hasSuggestion ? "Relay has a suggestion" : "Ask Relay"}
        </button>
      </div>
      <div
        className={`lg:grid lg:h-[calc(100dvh-105px)] lg:grid-cols-[clamp(22rem,32vw,32rem)_minmax(0,1fr)] ${
          showChat
            ? "lg:grid-rows-[minmax(0,1fr)_20rem] xl:grid-cols-[clamp(22rem,32vw,32rem)_minmax(0,1fr)_clamp(20rem,26vw,25rem)] xl:grid-rows-[minmax(0,1fr)]"
            : "lg:grid-rows-[minmax(0,1fr)]"
        }`}
      >
        <div className={`pb-2 lg:overflow-y-auto ${showChat ? "lg:row-span-2 xl:row-span-1" : ""}`}>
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
            <p className="self-center text-muted">Next call at {NEXT_CALL.time}</p>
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
                    onClick={() => press(section.items, "approved")}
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
                      guess={hasOpenGuess(state, approval)}
                      selected={approval.id === selectedId}
                      checked={state.checked.includes(approval.id)}
                      ticking={state.checked.length > 0}
                      onSelect={() => select(approval.id)}
                      onCheck={view === "done" ? undefined : () => dispatch({ type: "check", id: approval.id })}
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
                guess={hasOpenGuess(state, selected)}
                edit={state.edits[selected.id]}
                requests={quickRequests(state, selected)}
                skipped={skippedFields[selected.id] ?? []}
                onRequest={(text) => send(text, selected.id)}
                onReopen={() => reopen(selected.id)}
                onToggleField={(field) => perform({ type: "toggleField", id: selected.id, field })}
              />
            )}
            {!selected && view === "review" && (
              <Finished later={counts.later} done={counts.done} onOpen={openView} />
            )}
          </div>

          <div className="sticky bottom-0 border-t border-line bg-surface">
            {last && (
              <div className="flex h-9 items-center justify-between gap-4 bg-page px-6 text-sm text-muted sm:px-8">
                <p role="status" className="truncate">
                  {last.label}
                </p>
                <button
                  type="button"
                  aria-keyshortcuts="Z"
                  onClick={undo}
                  className="shrink-0 font-medium text-accent hover:underline hover:underline-offset-4"
                >
                  Undo <kbd aria-hidden className="font-sans text-xs font-normal opacity-70 pointer-coarse:hidden">Z</kbd>
                </button>
              </div>
            )}
            {decidable && (
              <div className="flex flex-wrap items-center gap-2 px-6 py-3 sm:px-8">
                <Action
                  primary
                  shortcut="A"
                  disabled={!canApprove(selected)}
                  onClick={() => press([selected], "approved")}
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
                    onPick={(when) => press([selected], "scheduled", when)}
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
                      onPick={(when) => press([selected], "snoozed", when)}
                    />
                    <Action shortcut="R" onClick={() => press([selected], "rejected")}>
                      Reject
                    </Action>
                  </>
                )}
              </div>
            )}
          </div>
        </section>

        {showChat && (
          <Chat
            state={state}
            about={selected}
            thinking={pending !== null}
            onSend={(text) => send(text, state.checked.length > 0 ? null : selectedId)}
            onOpen={select}
            onAnswer={answerSuggestion}
            onClearChecked={() => dispatch({ type: "clearChecked" })}
            onRemoveRule={removeRule}
          />
        )}
      </div>
    </>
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
