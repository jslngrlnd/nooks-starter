"use client";

import { CATEGORIES, CATEGORY_ORDER, type Category, HISTORY } from "@/lib/data";
import type { Decision } from "./decisions";

/** Auto-send unlocks at this unedited approval rate over at least MIN_REVIEWS. A guess, not research. */
export const THRESHOLD = 0.9;
export const MIN_REVIEWS = 20;

export type Trust = {
  category: Category;
  reviewed: number;
  unedited: number;
  rate: number;
  eligible: boolean;
};

/** Last week's history plus today's decisions, per email type. */
export function trustByCategory(today: { category: Category; decision: Decision }[]): Trust[] {
  return CATEGORY_ORDER.map((category) => {
    const mine = today.filter((t) => t.category === category);
    const reviewed = HISTORY[category].reviewed + mine.length;
    const unedited =
      HISTORY[category].unedited +
      mine.filter((t) => t.decision.status === "approved" && !t.decision.edited).length;
    const rate = reviewed ? unedited / reviewed : 0;
    return { category, reviewed, unedited, rate, eligible: rate >= THRESHOLD && reviewed >= MIN_REVIEWS };
  });
}

export function TrustMeter({
  trust,
  enabled,
  onEnable,
  onDisable,
}: {
  trust: Trust[];
  enabled: Set<Category>;
  onEnable: (t: Trust) => void;
  onDisable: (t: Trust) => void;
}) {
  return (
    <section aria-labelledby="trust-heading" className="mt-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="trust-heading" className="text-sm font-medium">
          Earning auto-send
        </h2>
        <p className="text-xs text-muted">
          Unlocks at {THRESHOLD * 100}% approved without edits, over {MIN_REVIEWS}+ reviews. Includes
          last week’s reviews (sample data).
        </p>
      </div>
      <ul className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {trust.map((t) => {
          const on = enabled.has(t.category);
          const pct = Math.round(t.rate * 100);
          const needed = MIN_REVIEWS - t.reviewed;
          return (
            <li
              key={t.category}
              data-category={t.category}
              className={`rounded-xl border bg-surface px-4 py-2.5 ${
                t.eligible || on ? "border-accent" : "border-line"
              }`}
            >
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-sm font-medium">{CATEGORIES[t.category].label}</p>
                <p className="text-lg font-semibold tabular-nums">{pct}%</p>
              </div>
              <div aria-hidden className="relative mt-2 h-1.5 rounded-full bg-line">
                <div
                  className={`h-full rounded-full transition-[width] ${t.eligible ? "bg-accent" : "bg-axis"}`}
                  style={{ width: `${pct}%` }}
                />
                <div
                  className="absolute -top-1 h-3.5 w-0.5 rounded-full bg-ink"
                  style={{ left: `${THRESHOLD * 100}%` }}
                />
              </div>
              <p className="mt-1.5 text-xs text-muted tabular-nums">
                {t.unedited} of {t.reviewed} approved without edits
              </p>
              <div className="mt-1.5 flex min-h-7 items-center text-xs" aria-live="polite">
                {on ? (
                  <p className="flex w-full items-center justify-between gap-2">
                    <span className="font-medium">
                      <span aria-hidden>✓ </span>Auto-send on
                    </span>
                    <button
                      type="button"
                      onClick={() => onDisable(t)}
                      className="text-xs text-muted underline-offset-2 hover:text-ink hover:underline"
                    >
                      Turn off
                    </button>
                  </p>
                ) : t.eligible ? (
                  <button
                    type="button"
                    onClick={() => onEnable(t)}
                    className="w-full rounded-lg border border-ink px-3 py-1 font-medium hover:bg-page"
                  >
                    Turn on auto-send
                  </button>
                ) : (
                  <p className="text-muted">
                    {t.rate < THRESHOLD
                      ? `${Math.max(1, THRESHOLD * 100 - pct)} points short of ${THRESHOLD * 100}%`
                      : `Eligible after ${needed} more ${needed === 1 ? "review" : "reviews"}`}
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
