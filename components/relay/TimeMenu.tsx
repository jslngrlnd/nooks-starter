"use client";

import { useEffect, useRef } from "react";
import { capitalize, formatWhen, missesDeadline, NOW } from "@/lib/time";
import { Action } from "./Action";

/** A button that opens suggested times, plus a field for any other time. */
export function TimeMenu({
  label,
  shortcut,
  times,
  dueInHours,
  open,
  onOpenChange,
  onPick,
}: {
  label: string;
  shortcut: string;
  times: readonly string[];
  dueInHours: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPick: (when: string) => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const focusTrigger = () => root.current?.querySelector("button")?.focus();

  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) onOpenChange(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open, onOpenChange]);

  function pick(when: string) {
    focusTrigger();
    onPick(when);
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      focusTrigger();
      onOpenChange(false);
      return;
    }
    const by = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
    if (!by || event.target instanceof HTMLInputElement) return;
    event.preventDefault();
    const options = [...event.currentTarget.querySelectorAll<HTMLElement>("button[data-time], input")];
    options[options.indexOf(event.target as HTMLElement) + by]?.focus();
  }

  return (
    <div ref={root} className="relative">
      <Action
        shortcut={shortcut}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => onOpenChange(!open)}
      >
        {label}
      </Action>
      {open && (
        <div
          role="dialog"
          aria-label={label}
          onKeyDown={onKeyDown}
          className="absolute bottom-full left-0 z-10 mb-2 w-72 rounded-lg border border-line bg-surface py-1.5 text-sm shadow-[0_8px_24px_-6px_rgb(26_28_43/0.22)]"
        >
          {times.map((when, i) => (
            <button
              key={when}
              type="button"
              data-time
              autoFocus={i === 0}
              onClick={() => pick(when)}
              className="flex h-9 w-full items-center justify-between gap-3 px-3.5 text-left -outline-offset-2 hover:bg-page focus-visible:bg-page"
            >
              {capitalize(formatWhen(when))}
              {missesDeadline(when, dueInHours) && <span className="text-danger">After it’s due</span>}
            </button>
          ))}
          <form
            className="mt-1.5 flex items-end gap-2 border-t border-line px-3.5 pt-2.5 pb-1.5"
            onSubmit={(event) => {
              event.preventDefault();
              pick(String(new FormData(event.currentTarget).get("when")));
            }}
          >
            <label className="min-w-0 flex-1 text-muted">
              Another time
              <input
                type="datetime-local"
                name="when"
                required
                min={NOW}
                defaultValue="2026-12-17T09:00"
                className="mt-1 block h-9 w-full rounded-md border border-line bg-surface px-2 text-ink"
              />
            </label>
            <button
              type="submit"
              className="h-9 rounded-md border border-line px-3 font-medium hover:bg-page"
            >
              Set
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
