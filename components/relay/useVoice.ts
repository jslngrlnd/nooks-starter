"use client";

import { useEffect, useRef, useState } from "react";

/** The parts of the browser's speech recognition we use. TypeScript doesn't ship them. */
type Recognition = {
  lang: string;
  interimResults: boolean;
  onstart: (() => void) | null;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};
type RecognitionWindow = Window & {
  SpeechRecognition?: new () => Recognition;
  webkitSpeechRecognition?: new () => Recognition;
};

export type VoiceProblem = "unsupported" | "blocked" | "silent" | "no-mic" | "offline" | "failed";

const PROBLEMS: Record<string, VoiceProblem> = {
  "not-allowed": "blocked",
  "service-not-allowed": "blocked",
  "no-speech": "silent",
  "audio-capture": "no-mic",
  network: "offline",
};

/** Listens for one sentence at a time. It ends by itself when the speaker pauses. */
export function useVoice({
  onWords,
  onDone,
  onProblem,
}: {
  /** The words so far, updated while someone speaks. */
  onWords: (text: string) => void;
  onDone: (text: string) => void;
  onProblem: (problem: VoiceProblem) => void;
}) {
  const [listening, setListening] = useState(false);
  const current = useRef<Recognition | null>(null);

  useEffect(() => () => current.current?.abort(), []);

  function start() {
    if (current.current) return;
    const { SpeechRecognition, webkitSpeechRecognition } = window as RecognitionWindow;
    const Recognizer = SpeechRecognition ?? webkitSpeechRecognition;
    if (!Recognizer) return onProblem("unsupported");

    const recognition = new Recognizer();
    let words = "";
    let problem: VoiceProblem | null = null;
    let cancelled = false;
    recognition.lang = "en-US";
    recognition.interimResults = true;
    recognition.onstart = () => setListening(true);
    recognition.onresult = ({ results }) => {
      words = Array.from(results, (result) => result[0].transcript).join(" ").trim();
      onWords(words);
    };
    recognition.onerror = ({ error }) => {
      if (error === "aborted") cancelled = true;
      else problem = PROBLEMS[error] ?? "failed";
    };
    recognition.onend = () => {
      current.current = null;
      setListening(false);
      if (cancelled) return;
      if (problem) onProblem(problem);
      else if (words) onDone(words);
      else onProblem("silent");
    };
    current.current = recognition;
    try {
      recognition.start();
    } catch {
      current.current = null;
      onProblem("failed");
    }
  }

  return {
    listening,
    start,
    /** Finishes the sentence and uses what was heard. */
    stop: () => current.current?.stop(),
    /** Throws away what was heard. */
    cancel: () => current.current?.abort(),
  };
}
