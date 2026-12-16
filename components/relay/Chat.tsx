"use client";

import { useEffect, useRef, useState } from "react";
import type { Approval } from "@/lib/data";
import type { ChatMessage, QueueState, Suggestion } from "@/lib/queue";

export function Chat({
  state,
  about,
  thinking,
  onSend,
  onOpen,
  onAnswer,
  onClearChecked,
  onRemoveRule,
}: {
  state: QueueState;
  /** The open approval, which messages are about by default. */
  about: Approval | null;
  thinking: boolean;
  onSend: (text: string) => void;
  onOpen: (id: string) => void;
  onAnswer: (suggestion: Suggestion, accepted: boolean) => void;
  onClearChecked: () => void;
  onRemoveRule: (rule: string) => void;
}) {
  const { chat, checked, rules } = state;
  const [showRules, setShowRules] = useState(false);
  const log = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // The first message is a plan, so it should be read from the top.
    if (chat.length > 1) log.current?.scrollTo({ top: log.current.scrollHeight });
  }, [chat.length, thinking]);

  return (
    <section aria-labelledby="chat-title" className="flex min-h-0 flex-col border-line lg:border-l">
      <header className="flex h-11 shrink-0 items-center justify-between gap-4 border-b border-line px-5 text-sm">
        <h2 id="chat-title" className="font-semibold">
          Relay
        </h2>
        {rules.length > 0 && (
          <button
            type="button"
            aria-expanded={showRules}
            onClick={() => setShowRules(!showRules)}
            className="font-medium text-accent hover:underline hover:underline-offset-4"
          >
            Learned <span className="tabular-nums">{rules.length}</span>
          </button>
        )}
      </header>

      {showRules && rules.length > 0 && (
        <ul className="shrink-0 divide-y divide-line border-b border-line bg-surface px-5 text-sm">
          {rules.map((rule) => (
            <li key={rule} className="flex items-baseline justify-between gap-4 py-2.5">
              <span className="text-pretty">{rule}</span>
              <button
                type="button"
                onClick={() => onRemoveRule(rule)}
                aria-label={`Remove: ${rule}`}
                className="text-muted hover:text-ink hover:underline hover:underline-offset-4"
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <div
        ref={log}
        role="log"
        aria-label="Conversation with Relay"
        tabIndex={0}
        className="min-h-40 flex-1 space-y-5 overflow-y-auto px-5 py-4 text-sm -outline-offset-2"
      >
        {chat.map((message, i) => (
          <Message
            key={i}
            message={message}
            newTopic={message.aboutId !== chat.slice(0, i).findLast((m) => m.from === "maya")?.aboutId}
            state={state}
            onOpen={onOpen}
            onAnswer={onAnswer}
          />
        ))}
        {thinking && <p className="text-muted motion-safe:animate-pulse">Relay is working on it…</p>}
      </div>

      <Composer
        key={checked.length > 0 ? "ticked" : "open"}
        about={about}
        ticked={checked.length}
        disabled={thinking}
        onSend={onSend}
        onClearChecked={onClearChecked}
      />
    </section>
  );
}

function Message({
  message,
  newTopic,
  state,
  onOpen,
  onAnswer,
}: {
  message: ChatMessage;
  newTopic: boolean;
  state: QueueState;
  onOpen: (id: string) => void;
  onAnswer: (suggestion: Suggestion, accepted: boolean) => void;
}) {
  const title = (id?: string) => state.items.find((a) => a.id === id)?.title;
  if (message.from === "maya") {
    const topic = newTopic && title(message.aboutId);
    return (
      <div className="ml-8 flex flex-col items-end">
        {topic && <p className="mb-1 max-w-full truncate text-xs text-muted">{topic}</p>}
        <p className="rounded-lg bg-accent-soft px-3 py-2 break-words whitespace-pre-wrap">
          <span className="sr-only">You: </span>
          {message.text}
        </p>
      </div>
    );
  }

  const { suggestion } = message;
  // Nothing left to offer once Maya has decided those items herself.
  const offer = suggestion?.offer;
  const stale = offer?.type === "decide" && offer.ids.every((id) => state.outcomes[id]);
  return (
    <div className="space-y-3">
      <p className="leading-relaxed text-pretty">
        <span className="sr-only">Relay: </span>
        {[message.text, message.ask].filter(Boolean).join(" ")}
      </p>
      {message.lists?.map((list, i) => (
        <div key={i}>
          {list.name && <h3 className="mb-0.5 font-medium">{list.name}</h3>}
          <ul>
            {list.ids.map((id) => (
              <li key={id}>
                <button
                  type="button"
                  onClick={() => onOpen(id)}
                  className={`w-full truncate py-1 text-left hover:underline hover:underline-offset-4 ${
                    state.outcomes[id] ? "text-muted line-through" : "text-accent"
                  }`}
                >
                  {title(id)}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
      {suggestion && !suggestion.answer && !stale && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onAnswer(suggestion, true)}
            className="min-h-8 rounded-md border border-accent px-2.5 font-medium text-accent hover:bg-accent-soft"
          >
            {suggestion.accept}
          </button>
          <button
            type="button"
            onClick={() => onAnswer(suggestion, false)}
            className="min-h-8 rounded-md px-2.5 text-muted hover:text-ink"
          >
            {suggestion.decline}
          </button>
        </div>
      )}
      {suggestion?.answer && !(suggestion.offer.type === "say" && suggestion.answer === "accepted") && (
        <p className="text-muted">
          You chose “{suggestion.answer === "accepted" ? suggestion.accept : suggestion.decline}”.
        </p>
      )}
    </div>
  );
}

function Composer({
  about,
  ticked,
  disabled,
  onSend,
  onClearChecked,
}: {
  about: Approval | null;
  ticked: number;
  disabled: boolean;
  onSend: (text: string) => void;
  onClearChecked: () => void;
}) {
  const [text, setText] = useState("");

  function send() {
    const message = text.trim();
    if (!message || disabled) return;
    onSend(message);
    setText("");
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        send();
      }}
      className="shrink-0 px-5 pb-3.5 text-sm"
    >
      {ticked > 0 && (
        <div className="mb-2 flex flex-wrap items-center gap-2">
          {["Snooze these until tomorrow", "Remove these"].map((request) => (
            <button
              key={request}
              type="button"
              disabled={disabled}
              onClick={() => onSend(request)}
              className="min-h-8 rounded-md border border-line bg-surface px-2.5 font-medium hover:border-axis"
            >
              {request}
            </button>
          ))}
        </div>
      )}
      <div className="rounded-lg border border-axis bg-surface focus-within:border-accent">
        <p className="flex items-baseline justify-between gap-3 px-3 pt-2 text-xs text-muted">
          <span className="truncate">
            {ticked > 0 ? `About ${ticked} ticked` : about ? `About: ${about.title}` : "About your whole day"}
          </span>
          {ticked > 0 && (
            <button type="button" onClick={onClearChecked} className="shrink-0 hover:text-ink hover:underline">
              Untick
            </button>
          )}
        </p>
        <div className="flex items-end gap-2 pr-2 pb-2">
          <textarea
            id="chat-input"
            aria-label="Message Relay"
            rows={2}
            value={text}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                send();
              } else if (event.key === "Escape") {
                event.currentTarget.blur();
              }
            }}
            placeholder={
              ticked > 0
                ? "What should I do with these?"
                : about
                  ? "Change it, ask why, or plan your day"
                  : "Plan my day, or add a follow-up for Acme"
            }
            className="min-w-0 flex-1 resize-none bg-transparent px-3 pt-1 outline-none placeholder:text-muted"
          />
          <button
            type="submit"
            disabled={disabled || text.trim() === ""}
            className="h-8 rounded-md bg-accent px-3 font-medium text-surface disabled:opacity-45"
          >
            Ask
          </button>
        </div>
      </div>
    </form>
  );
}
