"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { track } from "@/lib/track";
import { useVoice, type VoiceProblem } from "./useVoice";

/** How Maya replied. */
export type Via = "click" | "typed" | "voice" | "suggestion";

const PROBLEM: Record<VoiceProblem, string> = {
  unsupported: "This browser can’t listen. You can type instead, or open Relay in Chrome.",
  blocked: "Relay can’t use your microphone. Allow it in the address bar, or type instead.",
  silent: "I didn’t hear anything. Tap the microphone to try again.",
  "no-mic": "I can’t find a microphone. Connect one, or type instead.",
  offline: "Voice needs an internet connection. You can type instead.",
  failed: "Voice stopped working. Tap the microphone to try again, or type instead.",
};

/** One place to type, talk or pick a suggestion. */
export function AskBox({
  placeholder,
  replies,
  suggestions,
  waiting,
  onSend,
}: {
  placeholder: string;
  /** Yes and no to Relay's question. Always visible, unlike suggestions. */
  replies: [string, string] | null;
  suggestions: string[];
  /** Relay is working on a reply. */
  waiting: boolean;
  onSend: (text: string, via: Via) => void;
}) {
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [problem, setProblem] = useState<VoiceProblem | null>(null);
  /** Voice stays on between replies, so Maya can keep talking until she stops. */
  const [handsFree, setHandsFree] = useState(false);

  const stopped = useRef(false);

  const voice = useVoice({
    onWords: setText,
    onDone: (words) => {
      void track("voice_finished");
      setText("");
      // Tapping the microphone to stop ends the hands-free session too.
      setHandsFree(!stopped.current);
      onSend(words, "voice");
    },
    onProblem: (found) => {
      setText("");
      // Going quiet after a reply is a normal way to finish, not a problem.
      if (!(found === "silent" && handsFree)) setProblem(found);
      if (found !== "silent") void track("voice_failed", { reason: found });
      setHandsFree(false);
    },
  });

  const wasWaiting = useRef(false);
  const onWaiting = useEffectEvent(() => {
    if (wasWaiting.current && !waiting && handsFree) voice.start();
    wasWaiting.current = waiting;
  });
  useEffect(() => onWaiting(), [waiting]);

  function toggleVoice() {
    setProblem(null);
    if (voice.listening) {
      stopped.current = true;
      voice.stop();
      return;
    }
    stopped.current = false;
    void track("voice_started");
    setText("");
    setOpen(false);
    voice.start();
  }

  function send(message: string, via: Via) {
    const trimmed = message.trim();
    if (!trimmed || waiting) return;
    voice.cancel();
    setText("");
    setProblem(null);
    onSend(trimmed, via);
  }

  const typing = text.trim() !== "" && !voice.listening;
  const note = voice.listening
    ? "Listening. Pause when you’re done."
    : problem
      ? PROBLEM[problem]
      : null;

  const offering = open && !waiting && text === "" && !voice.listening;
  // A new set pops in one after another, as if handed over by Relay.
  const more = suggestions.map((suggestion, i) => (
    <li key={suggestion} className="pop" style={{ animationDelay: `${i * 70}ms` }}>
      <button
        type="button"
        onClick={() => send(suggestion, "suggestion")}
        className="min-h-11 rounded-full bg-accent-soft px-4.5 font-medium text-accent transition-transform hover:bg-accent hover:text-surface active:scale-95"
      >
        {suggestion}
      </button>
    </li>
  ));

  return (
    <div>
      {replies && (
        <ul aria-label="Replies" className={`flex flex-wrap gap-2 pb-3.5 ${waiting ? "invisible" : ""}`}>
          {replies.map((reply, i) => (
            <li key={reply}>
              <button
                type="button"
                onClick={() => send(reply, "click")}
                className={`min-h-11 rounded-full border px-5 font-medium ${
                  i === 0
                    ? "border-accent bg-accent text-surface hover:opacity-90"
                    : "border-axis hover:border-ink"
                }`}
              >
                {reply}
              </button>
            </li>
          ))}
          {offering && more}
        </ul>
      )}
      <form
        onSubmit={(event) => {
          event.preventDefault();
          send(text, "typed");
        }}
        className={`flex items-center gap-2 rounded-[1.75rem] border bg-surface py-2 pr-2 pl-6 transition-shadow ${
          voice.listening
            ? "border-accent shadow-[0_0_0_4px_var(--accent-soft)]"
            : "border-axis focus-within:border-accent focus-within:shadow-[0_0_0_4px_var(--accent-soft)]"
        }`}
      >
        <input
          id="ask"
          type="text"
          autoComplete="off"
          aria-label="Reply to Relay"
          aria-describedby="ask-note"
          value={text}
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)}
          onChange={(event) => {
            if (voice.listening) voice.cancel();
            setHandsFree(false);
            setText(event.target.value);
          }}
          onKeyDown={(event) => {
            if (event.key !== "Escape") return;
            voice.cancel();
            setHandsFree(false);
            setText("");
            setOpen(false);
            event.currentTarget.blur();
          }}
          placeholder={voice.listening ? "Go ahead" : placeholder}
          className="h-12 min-w-0 flex-1 bg-transparent text-lg outline-none placeholder:text-muted"
        />
        {typing && (
          <button
            type="submit"
            disabled={waiting}
            className="grid size-12 shrink-0 place-items-center rounded-full bg-accent text-surface hover:opacity-90 disabled:opacity-45"
          >
            <span className="sr-only">Send reply</span>
            <svg aria-hidden viewBox="0 0 24 24" className="size-5" {...STROKE}>
              <path d="M12 19V5M6 11l6-6 6 6" />
            </svg>
          </button>
        )}
        {!typing && (
          <button
            type="button"
            aria-pressed={voice.listening}
            onClick={toggleVoice}
            className={`relative grid size-12 shrink-0 place-items-center rounded-full ${
              voice.listening ? "listening bg-accent text-surface" : "bg-accent-soft text-accent hover:bg-accent hover:text-surface"
            }`}
          >
            <span className="sr-only">{voice.listening ? "Stop listening" : "Talk to Relay"}</span>
            <svg aria-hidden viewBox="0 0 24 24" className="size-5.5" {...STROKE}>
              <rect x="9" y="3" width="6" height="11" rx="3" />
              <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3" />
            </svg>
          </button>
        )}
      </form>

      <p id="ask-note" role="status" className={note ? "px-6 pt-2.5 text-sm text-muted" : "sr-only"}>
        {note}
      </p>

      {!replies && offering && (
        <ul key={suggestions.join()} aria-label="Suggestions" className="flex flex-wrap gap-2 pt-3">
          {more}
        </ul>
      )}
    </div>
  );
}

const STROKE = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.9,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;
