"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CATEGORIES, CATEGORY_ORDER, type Category, DRAFTS, REP } from "@/lib/data";
import { track } from "@/lib/track";
import { confidenceLevel } from "./confidence";
import { type Content, DraftCard } from "./DraftCard";
import { type Trust, TrustMeter, trustByCategory } from "./TrustMeter";
import { type Decision, REJECT_REASONS, type RejectReason, reasonLabel } from "./decisions";

// Grouped by email type, so similar drafts are reviewed together.
const ORDERED = CATEGORY_ORDER.flatMap((c) => DRAFTS.filter((d) => d.category === c));

/** Shortcuts shouldn't fire while the rep is typing. */
const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));

export function ReviewQueue() {
  const [index, setIndex] = useState(0);
  const [decisions, setDecisions] = useState<Record<string, Decision>>({});
  const [history, setHistory] = useState<string[]>([]);
  const [rejecting, setRejecting] = useState(false);
  const [editing, setEditing] = useState(false);
  const [edits, setEdits] = useState<Record<string, Content>>({});
  const [autoSend, setAutoSend] = useState<Set<Category>>(new Set());

  const draft = ORDERED[index];
  const decision = decisions[draft.id];
  const reviewed = Object.keys(decisions).length;
  const cleared = reviewed === ORDERED.length;
  const lastId = history.at(-1);
  const trust = trustByCategory(
    ORDERED.filter((d) => decisions[d.id]).map((d) => ({ category: d.category, decision: decisions[d.id] })),
  );
  const content = edits[draft.id] ?? { subject: draft.subject, body: draft.body };

  const viewedAt = useRef(new Map<string, number>());
  const shownAt = useRef(0);
  const startedAt = useRef(0);
  const sentIntent = useRef(false);
  const sentCleared = useRef(false);
  const listRef = useRef<HTMLOListElement>(null);

  useEffect(() => {
    shownAt.current = Date.now();
    startedAt.current ||= shownAt.current;
    listRef.current?.querySelector(`[data-id="${draft.id}"]`)?.scrollIntoView({ block: "nearest" });
    // One draft_viewed per draft per page load.
    if (viewedAt.current.has(draft.id)) return;
    viewedAt.current.set(draft.id, shownAt.current);
    void track("draft_viewed", { draftId: draft.id, category: draft.category });
  }, [draft]);

  useEffect(() => {
    if (!cleared || sentCleared.current) return;
    sentCleared.current = true;
    const approved = Object.values(decisions).filter((d) => d.status === "approved").length;
    void track("queue_cleared", {
      approved,
      rejected: ORDERED.length - approved,
      msTotal: Date.now() - startedAt.current,
    });
  }, [cleared, decisions]);

  /** Moves to the next draft still waiting, wrapping round to the top. */
  const advance = useCallback(
    (done: Record<string, Decision>) => {
      for (let step = 1; step <= ORDERED.length; step++) {
        const next = (index + step) % ORDERED.length;
        if (!done[ORDERED[next].id]) return setIndex(next);
      }
    },
    [index],
  );

  const decide = useCallback(
    (next: Decision) => {
      if (decisions[draft.id]) return;
      const props = {
        draftId: draft.id,
        category: draft.category,
        msOnDraft: Date.now() - shownAt.current,
      };
      if (next.status === "approved") {
        void track("draft_approved", {
          ...props,
          edited: next.edited,
          ...(sentIntent.current ? {} : { intent: true }),
        });
        sentIntent.current = true;
      } else {
        void track("draft_rejected", { ...props, reason: next.reason });
      }
      const done = { ...decisions, [draft.id]: next };
      setDecisions(done);
      setHistory((h) => [...h, draft.id]);
      setRejecting(false);
      setEditing(false);
      advance(done);
    },
    [advance, decisions, draft],
  );

  const undo = useCallback(
    (id: string) => {
      const previous = decisions[id];
      if (!previous) return;
      const target = ORDERED.findIndex((d) => d.id === id);
      void track("decision_undone", {
        draftId: id,
        category: ORDERED[target].category,
        undid: previous.status,
      });
      setDecisions((all) => {
        const rest = { ...all };
        delete rest[id];
        return rest;
      });
      setHistory((h) => h.filter((x) => x !== id));
      setRejecting(false);
      setEditing(false);
      setIndex(target);
    },
    [decisions],
  );

  function setAutoSendFor(t: Trust, on: boolean) {
    void track(on ? "autosend_enabled" : "autosend_disabled", {
      category: t.category,
      rate: Math.round(t.rate * 1000) / 1000,
      reviewed: t.reviewed,
    });
    setAutoSend((all) => {
      const next = new Set(all);
      if (on) next.add(t.category);
      else next.delete(t.category);
      return next;
    });
  }

  /** Saves the rep's edit and approves. Unchanged text counts as unedited. */
  const saveEdit = useCallback(
    (next: Content) => {
      const original = { subject: draft.subject, body: draft.body };
      const changed = next.subject !== original.subject || next.body !== original.body;
      setEdits((all) => {
        const rest = { ...all };
        if (changed) rest[draft.id] = next;
        else delete rest[draft.id];
        return rest;
      });
      decide({ status: "approved", edited: changed });
    },
    [decide, draft],
  );

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (isTyping(event.target) || event.metaKey || event.ctrlKey || event.altKey) return;
      const key = event.key.toLowerCase();
      const handled = () => event.preventDefault();

      if (rejecting) {
        const reason = REJECT_REASONS[Number(key) - 1];
        if (reason) {
          handled();
          decide({ status: "rejected", reason: reason.value });
        } else if (key === "escape") {
          handled();
          setRejecting(false);
        }
        return;
      }
      if (editing) return;
      if (key === "j" || key === "arrowdown") {
        handled();
        setIndex((i) => Math.min(ORDERED.length - 1, i + 1));
      } else if (key === "k" || key === "arrowup") {
        handled();
        setIndex((i) => Math.max(0, i - 1));
      } else if (key === "e" && !decision) {
        handled();
        setEditing(true);
      } else if (key === "a" && !decision) {
        handled();
        decide({ status: "approved", edited: false });
      } else if (key === "r" && !decision) {
        handled();
        setRejecting(true);
      } else if (key === "z" && history.length > 0) {
        handled();
        undo(history.at(-1)!);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [decide, decision, editing, history, rejecting, undo]);

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Good morning, {REP.name.split(" ")[0]}
          </h1>
          <p className="mt-1 text-sm text-muted">
            Your agent drafted {ORDERED.length} emails overnight.{" "}
            <span className="text-ink">
              {reviewed} of {ORDERED.length} reviewed
            </span>
          </p>
        </div>
        <p className="text-sm text-muted">
          <Kbd>J</Kbd> <Kbd>K</Kbd> move · <Kbd>A</Kbd> approve · <Kbd>E</Kbd> edit ·{" "}
          <Kbd>R</Kbd> reject ·{" "}
          <Kbd>Z</Kbd> undo
        </p>
      </div>

      <div
        role="progressbar"
        aria-label="Drafts reviewed"
        aria-valuemin={0}
        aria-valuemax={ORDERED.length}
        aria-valuenow={reviewed}
        className="mt-4 h-1 overflow-hidden rounded-full bg-line"
      >
        <div
          className="h-full rounded-full bg-accent transition-[width]"
          style={{ width: `${(reviewed / ORDERED.length) * 100}%` }}
        />
      </div>

      <TrustMeter
        trust={trust}
        enabled={autoSend}
        onEnable={(t) => setAutoSendFor(t, true)}
        onDisable={(t) => setAutoSendFor(t, false)}
      />

      <div className="mt-6 grid gap-6 lg:grid-cols-[300px_1fr]">
        <nav aria-label="Drafts" className="lg:sticky lg:top-6 lg:self-start">
          <ol
            ref={listRef}
            className="max-h-72 overflow-y-auto rounded-xl border border-line bg-surface py-2 lg:max-h-[calc(100vh-12rem)]"
          >
            {CATEGORY_ORDER.map((category) => (
              <li key={category}>
                <p className="px-4 pt-3 pb-1 text-xs font-medium text-muted">
                  {CATEGORIES[category].label}
                </p>
                <ol>
                  {ORDERED.map((d, i) => {
                    if (d.category !== category) return null;
                    const done = decisions[d.id];
                    return (
                      <li key={d.id} data-id={d.id}>
                        <button
                          type="button"
                          onClick={() => {
                            setRejecting(false);
                            setEditing(false);
                            setIndex(i);
                          }}
                          aria-current={i === index ? "true" : undefined}
                          className={`block w-full px-4 py-2 text-left text-sm ${
                            i === index ? "bg-accent-soft" : "hover:bg-page"
                          }`}
                        >
                          <span className="flex items-center justify-between gap-2">
                            <span className={`truncate font-medium ${done ? "text-muted" : ""}`}>
                              {d.prospect.name}
                            </span>
                            <ListStatus decision={done} low={confidenceLevel(d.confidence) === "Low"} />
                          </span>
                          <span className="block truncate text-muted">{d.prospect.company}</span>
                        </button>
                      </li>
                    );
                  })}
                </ol>
              </li>
            ))}
          </ol>
        </nav>

        <div>
          {cleared && (
            <div role="status" className="mb-4 rounded-xl border border-line bg-surface px-6 py-5">
              <p className="font-medium">Queue cleared</p>
              <p className="mt-1 text-sm text-muted">
                {Object.values(decisions).filter((d) => d.status === "approved").length} approved,{" "}
                {Object.values(decisions).filter((d) => d.status === "rejected").length} rejected.
                Your call block can start.
              </p>
            </div>
          )}

          <DraftCard
            key={draft.id}
            draft={draft}
            content={content}
            editing={editing}
            onSave={saveEdit}
            onCancel={() => setEditing(false)}
          />

          <div
            className="sticky bottom-0 z-10 -mx-1 mt-4 flex flex-wrap items-end justify-between gap-3 bg-page/95 px-1 py-3 backdrop-blur"
            aria-live="polite"
          >
            <div className="min-w-0 flex-1">
            {decision ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface px-5 py-3">
                <p className="text-sm">
                  {decision.status === "approved" ? (
                    <>
                      <span aria-hidden>✓ </span>Approved{decision.edited ? " with edits" : ""}
                    </>
                  ) : (
                    <>
                      <span aria-hidden>✕ </span>Rejected: {reasonLabel(decision.reason)}
                    </>
                  )}
                </p>
                <button
                  type="button"
                  onClick={() => undo(draft.id)}
                  className="rounded-lg border border-line px-3 py-1.5 text-sm hover:bg-page"
                >
                  Undo
                </button>
              </div>
            ) : editing ? null : rejecting ? (
              <RejectReasons
                onPick={(reason) => decide({ status: "rejected", reason })}
                onCancel={() => setRejecting(false)}
              />
            ) : (
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => decide({ status: "approved", edited: false })}
                  className="rounded-lg bg-ink px-5 py-2.5 text-sm font-medium text-page hover:opacity-85"
                >
                  Approve and send <Shortcut>A</Shortcut>
                </button>
                <button
                  type="button"
                  onClick={() => setEditing(true)}
                  className="rounded-lg border border-line bg-surface px-5 py-2.5 text-sm font-medium hover:bg-page"
                >
                  Edit <Shortcut>E</Shortcut>
                </button>
                <button
                  type="button"
                  onClick={() => setRejecting(true)}
                  className="rounded-lg border border-line bg-surface px-5 py-2.5 text-sm font-medium hover:bg-page"
                >
                  Reject <Shortcut>R</Shortcut>
                </button>
                {confidenceLevel(draft.confidence) === "Low" && (
                  <p className="order-first basis-full text-sm text-danger">
                    Low confidence. Check the evidence before you approve.
                  </p>
                )}
              </div>
            )}
            </div>
            {lastId && lastId !== draft.id && decisions[lastId] && !editing && !rejecting && (
              <p className="flex items-center gap-2 text-sm text-muted">
                <span>
                  {decisions[lastId].status === "approved" ? "Approved" : "Rejected"}{" "}
                  {ORDERED.find((d) => d.id === lastId)?.prospect.name}
                </span>
                <button
                  type="button"
                  onClick={() => undo(lastId)}
                  className="rounded-md px-2 py-1 font-medium text-ink hover:bg-surface"
                >
                  Undo <Shortcut>Z</Shortcut>
                </button>
              </p>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

function RejectReasons({
  onPick,
  onCancel,
}: {
  onPick: (reason: RejectReason) => void;
  onCancel: () => void;
}) {
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => first.current?.focus(), []);
  return (
    <fieldset className="rounded-xl border border-line bg-surface px-5 py-4">
      <legend className="float-left w-full text-sm font-medium">
        Why are you rejecting this draft?
      </legend>
      <p className="clear-both pt-0.5 text-sm text-muted">Your agent learns from this.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {REJECT_REASONS.map((reason, i) => (
          <button
            key={reason.value}
            ref={i === 0 ? first : undefined}
            type="button"
            onClick={() => onPick(reason.value)}
            className="rounded-lg border border-line px-3 py-1.5 text-sm hover:bg-page"
          >
            {reason.label} <Shortcut>{i + 1}</Shortcut>
          </button>
        ))}
        <button type="button" onClick={onCancel} className="px-3 py-1.5 text-sm text-muted hover:text-ink">
          Cancel <Shortcut>Esc</Shortcut>
        </button>
      </div>
    </fieldset>
  );
}

function ListStatus({ decision, low }: { decision?: Decision; low: boolean }) {
  if (decision?.status === "approved") return <span className="shrink-0 text-xs text-muted">✓ Approved</span>;
  if (decision?.status === "rejected") return <span className="shrink-0 text-xs text-muted">✕ Rejected</span>;
  if (low) return <span className="shrink-0 text-xs text-danger">Low confidence</span>;
  return null;
}

function Shortcut({ children }: { children: React.ReactNode }) {
  return <span className="ml-1.5 text-xs opacity-60">{children}</span>;
}

export function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="inline-flex min-w-6 justify-center rounded border border-line bg-surface px-1.5 py-0.5 font-sans text-xs text-ink">
      {children}
    </kbd>
  );
}
