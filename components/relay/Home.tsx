"use client";

import { useEffect } from "react";
import { plate, replies } from "@/lib/briefing";
import { waitSuggestion } from "@/lib/assistant";
import { NEXT_CALL, type Approval } from "@/lib/data";
import type { ChatMessage, QueueState, Suggestion } from "@/lib/queue";
import { AskBox, type Via } from "./AskBox";
import { Draft, Fields, Thread } from "./Detail";

const OPENERS = ["Walk me through it", "What can wait?", "Add a follow-up for Acme"];

/** The front door: a greeting first, then a conversation about one prepared item at a time. */
export function Home({
  state,
  item,
  thinking,
  requests,
  onReply,
  onOpen,
  onViewAll,
  onToggleField,
  onSummary,
}: {
  state: QueueState;
  /** The approval in front of Maya. */
  item: Approval | null;
  thinking: boolean;
  /** Edits she can ask for in one tap. */
  requests: string[];
  onReply: (text: string, via: Via, offer?: Suggestion) => void;
  onOpen: (id: string) => void;
  onViewAll: () => void;
  onToggleField: (id: string, field: string) => void;
  onSummary: () => void;
}) {
  const talking = state.place === "talk";
  // What Maya just said, unless she opened something from a list instead.
  const said = state.chat.slice(-2).findLast((m) => m.from === "maya")?.text;
  const answer = state.chat.findLast((m) => m.from === "relay");
  const left = state.items.filter((a) => !state.outcomes[a.id]).length;
  const finished = left === 0 && !answer?.ask;
  const buttons = answer ? replies(answer, item) : null;

  // Each reply starts at the top of what Relay prepared.
  useEffect(() => {
    if (talking) window.scrollTo({ top: 0 });
  }, [talking, state.chat.length]);

  const suggestions = !talking
    ? OPENERS
    : item
      ? [
          ...requests.filter((r) => !answer?.suggestion || answer.suggestion.offer.type !== "say" || answer.suggestion.offer.text !== r),
          "Why this one?",
          "Skip it for now",
        ].slice(0, 2)
      : ["What’s next?", "What can wait?"];

  return (
    <div className="min-h-[calc(100dvh-57px)] bg-surface">
      <div className="mx-auto flex min-h-[calc(100dvh-57px)] max-w-[46rem] flex-col px-6">
        {talking ? (
          // With no draft to show, the words move down to sit with the question.
          <div className={`flex flex-1 flex-col pt-4 ${item || answer?.lists || finished ? "pb-6" : "justify-end pb-5"}`}>
            {said && (
              <p className="self-end rounded-2xl rounded-br-md bg-accent-soft px-4 py-2 break-words">
                <span className="sr-only">You: </span>
                {said}
              </p>
            )}
            <div aria-live="polite" aria-busy={thinking} className="mt-5">
              {thinking ? (
                <Thinking />
              ) : (
                answer && (
                  // A new key for each reply, so it settles in as an answer to Maya.
                  <div key={state.chat.length} className="settle">
                    <Answer
                      answer={answer}
                      item={item}
                      state={state}
                      finished={finished}
                      onOpen={onOpen}
                      onToggleField={onToggleField}
                    />
                  </div>
                )
              )}
            </div>
          </div>
        ) : (
          <Greeting state={state} />
        )}

        <div
          className={
            talking
              ? "sticky bottom-0 bg-surface pb-4 before:pointer-events-none before:absolute before:inset-x-0 before:bottom-full before:h-5 before:bg-linear-to-t before:from-surface before:to-transparent"
              : "pt-8"
          }
        >
          {talking && answer?.ask && (
            <p aria-live="polite" className={`pb-3 text-lg font-medium text-pretty ${thinking ? "invisible" : ""}`}>
              {answer.ask}
            </p>
          )}
          <AskBox
            placeholder={talking ? "Reply, or ask for a change" : "Type or talk to Relay"}
            replies={talking ? buttons : null}
            suggestions={suggestions}
            waiting={thinking}
            onSend={onReply}
          />
          {talking && (
            <div className="mt-3 flex min-h-6 flex-wrap items-baseline justify-between gap-x-6 gap-y-1 text-sm text-muted">
              <button type="button" onClick={onSummary} className="hover:text-ink hover:underline hover:underline-offset-4">
                Back to today
              </button>
              <span className="flex gap-6">
                {state.last && (
                  <button
                    type="button"
                    onClick={() => onReply("Undo", "click")}
                    className="font-medium text-accent hover:underline hover:underline-offset-4"
                  >
                    Undo<span className="sr-only">: {state.last.label}</span>
                  </button>
                )}
                <ViewAll left={left} onClick={onViewAll} />
              </span>
            </div>
          )}
        </div>

        {!talking && <Plate state={state} left={left} onReply={onReply} onOpen={onOpen} onViewAll={onViewAll} />}
      </div>
    </div>
  );
}

function ViewAll({ left, onClick }: { left: number; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="font-medium text-accent hover:underline hover:underline-offset-4"
    >
      {left > 0 ? `View all ${left}` : "See what’s done"}
    </button>
  );
}

function Greeting({ state }: { state: QueueState }) {
  const rows = plate(state);
  const soon = rows.filter((r) => r.id !== "wait").reduce((sum, r) => sum + r.items.length, 0);
  const fresh = Object.keys(state.outcomes).length === 0;
  return (
    <div className="pt-[clamp(1.5rem,7vh,6rem)]">
      <h1 className="text-[clamp(2.75rem,8vw,4.75rem)] leading-[1.02] font-medium tracking-[-0.035em] text-balance">
        {fresh ? "Good afternoon, Maya." : soon > 0 ? "Welcome back, Maya." : "You’re clear, Maya."}
      </h1>
      <p className="mt-5 max-w-[36rem] text-[1.375rem] leading-snug text-pretty text-muted">
        {fresh && "You’ve had four calls today, and the next is in ten minutes. I’ve prepared the follow-ups. "}
        {soon > 0
          ? `${capitalizedNumber(soon)} ${soon === 1 ? "needs" : "need"} you today.`
          : `Nothing else needs you before ${NEXT_CALL.company} at ${NEXT_CALL.time}.`}
      </p>
    </div>
  );
}

const NUMBERS = ["None", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];
const capitalizedNumber = (n: number) => NUMBERS[n] ?? String(n);

const TONE: Record<string, string> = {
  now: "bg-urgent-soft text-urgent hover:bg-urgent-soft",
  today: "hover:bg-page",
  wait: "text-muted hover:bg-page",
};

/** What's waiting, and one thing Maya can settle with a click. */
function Plate({
  state,
  left,
  onReply,
  onOpen,
  onViewAll,
}: {
  state: QueueState;
  left: number;
  onReply: (text: string, via: Via, offer?: Suggestion) => void;
  onOpen: (id: string) => void;
  onViewAll: () => void;
}) {
  const rows = plate(state);
  const wait = rows.find((r) => r.id === "wait")?.items ?? [];
  const offer = wait.length > 0 ? waitSuggestion(wait) : null;
  return (
    <section aria-label="What’s waiting for you" className="pt-7 pb-8">
      <ul className="-mx-4">
        {rows.map(({ id, label, items }) => (
          <li key={id}>
            <button
              type="button"
              onClick={() => onOpen(items[0].id)}
              className={`flex w-full items-baseline gap-4 rounded-xl px-4 py-2.5 text-left ${TONE[id]}`}
            >
              <span className="w-7 shrink-0 text-xl font-semibold tabular-nums">{items.length}</span>
              <span className="shrink-0">{label}</span>
              <span className={`hidden min-w-0 flex-1 truncate text-right text-sm sm:block ${id === "now" ? "" : "text-muted"}`}>
                {items.length === 1 ? items[0].title : companies(items)}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
        {offer && (
          <button
            type="button"
            onClick={() => onReply(offer.accept, "click", offer)}
            className="min-h-11 rounded-full bg-accent px-5 font-medium text-surface hover:opacity-90"
          >
            {offer.accept}
          </button>
        )}
        <ViewAll left={left} onClick={onViewAll} />
      </div>
    </section>
  );
}

/** "Halden Health, Acme and 1 more" */
function companies(items: Approval[]) {
  const names = [...new Set(items.map((a) => a.deal.company))];
  return names.length <= 3
    ? names.join(", ").replace(/, ([^,]*)$/, " and $1")
    : `${names.slice(0, 2).join(", ")} and ${names.length - 2} more`;
}

function Answer({
  answer,
  item,
  state,
  finished,
  onOpen,
  onToggleField,
}: {
  answer: ChatMessage;
  item: Approval | null;
  state: QueueState;
  /** Nothing is left to review. */
  finished: boolean;
  onOpen: (id: string) => void;
  onToggleField: (id: string, field: string) => void;
}) {
  const showTitles = (answer.lists?.length ?? 0) > 0;
  return (
    <>
      <p
        className={`text-pretty ${
          finished
            ? "pt-6 text-[clamp(2rem,6vw,3.25rem)] leading-[1.08] font-medium tracking-[-0.03em] "
            : answer.text.length > 150 ? "text-xl leading-snug" : "text-[1.625rem] leading-snug tracking-[-0.015em]"
        }`}
      >
        {answer.text}
      </p>
      {showTitles && (
        <div className="mt-5 space-y-5">
          {answer.lists!.map((list, i) => (
            <div key={i}>
              {list.name && <h2 className="mb-1 font-semibold">{list.name}</h2>}
              <ul>
                {list.ids.map((id) => {
                  const title = state.items.find((a) => a.id === id)?.title;
                  return (
                    <li key={id}>
                      <button
                        type="button"
                        onClick={() => onOpen(id)}
                        className="py-1 text-left text-accent hover:underline hover:underline-offset-4"
                      >
                        {title}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      )}
      {item && !showTitles && (
        <article aria-label={item.title} className="mt-4 rounded-2xl bg-page px-5 py-4 text-[0.9375rem] sm:px-6">
          {item.kind === "crm" ? (
            <Fields
              approval={item}
              locked={false}
              edit={state.edits[item.id]}
              skipped={state.skippedFields[item.id] ?? []}
              onToggle={(field) => onToggleField(item.id, field)}
            />
          ) : (
            <Draft approval={item} edit={state.edits[item.id]} />
          )}
          {item.kind !== "crm" && item.thread.length > 0 && (
            <details className="mt-5 text-sm">
              <summary className="w-fit cursor-pointer text-muted hover:text-ink">Earlier messages</summary>
              <Thread messages={item.thread} />
            </details>
          )}
        </article>
      )}
    </>
  );
}

function Thinking() {
  return (
    <p className="flex h-9 items-center gap-1.5">
      <span className="sr-only">Relay is thinking</span>
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          aria-hidden
          className="size-2 rounded-full bg-axis motion-safe:animate-pulse"
          style={{ animationDelay: `${i * 160}ms` }}
        />
      ))}
    </p>
  );
}
