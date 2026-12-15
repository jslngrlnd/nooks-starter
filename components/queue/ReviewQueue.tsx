"use client";

import { useEffect, useRef, useState } from "react";
import { CATEGORIES, CATEGORY_ORDER, DRAFTS, REP } from "@/lib/data";
import { track } from "@/lib/track";
import { confidenceLevel } from "./confidence";
import { DraftCard } from "./DraftCard";

// Grouped by email type, so similar drafts are reviewed together.
const ORDERED = CATEGORY_ORDER.flatMap((c) => DRAFTS.filter((d) => d.category === c));

/** Shortcuts shouldn't fire while the rep is typing. */
const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));

export function ReviewQueue() {
  const [index, setIndex] = useState(0);
  const draft = ORDERED[index];
  const viewedAt = useRef(new Map<string, number>());
  const listRef = useRef<HTMLOListElement>(null);

  // One draft_viewed per draft per page load.
  useEffect(() => {
    if (viewedAt.current.has(draft.id)) return;
    viewedAt.current.set(draft.id, Date.now());
    void track("draft_viewed", { draftId: draft.id, category: draft.category });
  }, [draft]);

  useEffect(() => {
    listRef.current
      ?.querySelector(`[data-id="${draft.id}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [draft]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (isTyping(event.target) || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === "j" || event.key === "ArrowDown") {
        event.preventDefault();
        setIndex((i) => Math.min(ORDERED.length - 1, i + 1));
      } else if (event.key === "k" || event.key === "ArrowUp") {
        event.preventDefault();
        setIndex((i) => Math.max(0, i - 1));
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Good morning, {REP.name.split(" ")[0]}
          </h1>
          <p className="mt-1 text-sm text-muted">
            Your agent drafted {ORDERED.length} emails overnight.
          </p>
        </div>
        <p className="text-sm text-muted">
          <Kbd>J</Kbd> <Kbd>K</Kbd> to move
        </p>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[300px_1fr]">
        <nav aria-label="Drafts" className="lg:sticky lg:top-6 lg:self-start">
          <ol
            ref={listRef}
            className="max-h-72 overflow-y-auto rounded-xl border border-line bg-surface py-2 lg:max-h-[calc(100vh-11rem)]"
          >
            {CATEGORY_ORDER.map((category) => (
              <li key={category}>
                <p className="px-4 pt-3 pb-1 text-xs font-medium text-muted">
                  {CATEGORIES[category].label}
                </p>
                <ol>
                  {ORDERED.map((d, i) =>
                    d.category !== category ? null : (
                      <li key={d.id} data-id={d.id}>
                        <button
                          type="button"
                          onClick={() => setIndex(i)}
                          aria-current={i === index ? "true" : undefined}
                          className={`block w-full px-4 py-2 text-left text-sm ${
                            i === index ? "bg-accent-soft" : "hover:bg-page"
                          }`}
                        >
                          <span className="flex items-center justify-between gap-2">
                            <span className="truncate font-medium">{d.prospect.name}</span>
                            {confidenceLevel(d.confidence) === "Low" && (
                              <span className="shrink-0 text-xs text-danger">Low confidence</span>
                            )}
                          </span>
                          <span className="block truncate text-muted">{d.prospect.company}</span>
                        </button>
                      </li>
                    ),
                  )}
                </ol>
              </li>
            ))}
          </ol>
        </nav>

        <div aria-live="polite">
          <DraftCard draft={draft} />
        </div>
      </div>
    </>
  );
}

export function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="inline-flex min-w-6 justify-center rounded border border-line bg-surface px-1.5 py-0.5 font-sans text-xs text-ink">
      {children}
    </kbd>
  );
}
