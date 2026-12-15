import { REJECT_REASONS } from "../components/queue/decisions";
import { CATEGORIES, CATEGORY_ORDER } from "./data";
import type { StoredEvent } from "./events";

export type Metric = {
  label: string;
  /** Marks a metric that should stay low, with its target. */
  guardrail?: string;
  compute: (events: StoredEvent[]) => { value: string; detail: string; warn?: boolean };
};

export type Breakdown = {
  title: string;
  description: string;
  columns: string[];
  rows: (events: StoredEvent[]) => { key: string; label: string; share: number; value: string; extra?: string }[];
};

const pct = (share: number) => `${Math.round(share * 100)}%`;

/* ------------------------------------------------------------------ *
 * EDIT THIS PART FOR EACH PRODUCT, then run `npm run seed`.
 * ------------------------------------------------------------------ */

/** Funnel steps, in order. These are event names passed to track(). */
export const FUNNEL: readonly string[] = [
  "page_view",
  "draft_viewed",
  "draft_approved",
  "queue_cleared",
];

/** Label for the median time to the first event with `intent: true`. */
export const INTENT_LABEL = "Median time to first send";

/** The one big number. `compute` returns null when there's nothing to show yet. */
export const NORTH_STAR: {
  label: string;
  description: string;
  compute: (events: StoredEvent[]) => number | null;
  format: (value: number) => string;
} = {
  label: "Unedited approval rate",
  description: "Drafts approved without edits, out of every approve or reject. Undone decisions don’t count.",
  compute: (events) => {
    const all = decisions(events);
    return all.length === 0 ? null : all.filter(isUnedited).length / all.length;
  },
  format: (value) => pct(value),
};

/** Input metrics, shown as a row of numbers under the North Star. */
export const INPUT_METRICS: Metric[] = [
  {
    label: "Approvals per minute",
    compute: (events) => {
      let approvals = 0;
      let ms = 0;
      let sessions = 0;
      for (const list of bySession(decisions(events)).values()) {
        if (list.length < 2) continue;
        approvals += list.filter((d) => d.name === "draft_approved").length;
        ms += list.at(-1)!.ts - list[0].ts;
        sessions++;
      }
      return ms === 0
        ? { value: "–", detail: "Needs a session with 2 or more decisions" }
        : {
            value: (approvals / (ms / 60_000)).toFixed(1),
            detail: `From first to last decision, across ${sessions} ${sessions === 1 ? "session" : "sessions"}`,
          };
    },
  },
  {
    label: "Edit rate",
    compute: (events) => {
      const approved = decisions(events).filter((d) => d.name === "draft_approved");
      const edited = approved.filter((d) => d.props.edited === true).length;
      return approved.length === 0
        ? { value: "–", detail: "No approvals yet" }
        : { value: pct(edited / approved.length), detail: `${edited} of ${approved.length} approvals were edited` };
    },
  },
  {
    label: "Approved in under 3 seconds",
    guardrail: "Guardrail: aim for under 10%",
    compute: (events) => {
      const approved = decisions(events).filter((d) => d.name === "draft_approved");
      const fast = approved.filter((d) => Number(d.props.msOnDraft) < 3000).length;
      return approved.length === 0
        ? { value: "–", detail: "No approvals yet" }
        : {
            value: pct(fast / approved.length),
            detail: `${fast} of ${approved.length} approvals. A high number means rubber-stamping.`,
            warn: fast / approved.length > 0.1,
          };
    },
  },
];

/** Breakdowns, each shown as a table with bars. */
export const BREAKDOWNS: Breakdown[] = [
  {
    title: "Unedited approval rate by email type",
    description: "Auto-send unlocks at 90%",
    columns: ["Email type", "Unedited", "Decisions"],
    rows: (events) => {
      const all = decisions(events);
      return CATEGORY_ORDER.map((category) => {
        const mine = all.filter((d) => d.props.category === category);
        const rate = mine.length ? mine.filter(isUnedited).length / mine.length : 0;
        return {
          key: category,
          label: CATEGORIES[category].label,
          share: rate,
          value: mine.length ? pct(rate) : "–",
          extra: mine.length.toLocaleString("en-US"),
        };
      });
    },
  },
  {
    title: "Rejects by reason",
    description: "What the agent should learn from",
    columns: ["Reason", "Rejects"],
    rows: (events) => {
      const rejected = decisions(events).filter((d) => d.name === "draft_rejected");
      const counts = REJECT_REASONS.map((r) => ({
        ...r,
        count: rejected.filter((d) => d.props.reason === r.value).length,
      }));
      const max = Math.max(1, ...counts.map((c) => c.count));
      return counts.map((c) => ({
        key: c.value,
        label: c.label,
        share: c.count / max,
        value: c.count.toLocaleString("en-US"),
      }));
    },
  },
];

const isUnedited = (d: StoredEvent) => d.name === "draft_approved" && d.props.edited !== true;

/**
 * The approve or reject that stands for each draft in each session.
 * A later decision replaces an earlier one, and decision_undone removes it.
 */
export function decisions(events: StoredEvent[]) {
  const standing: StoredEvent[] = [];
  for (const list of bySession(events).values()) {
    const byDraft = new Map<string, StoredEvent>();
    for (const e of list) {
      const id = String(e.props.draftId);
      if (e.name === "draft_approved" || e.name === "draft_rejected") byDraft.set(id, e);
      else if (e.name === "decision_undone") byDraft.delete(id);
    }
    standing.push(...byDraft.values());
  }
  return standing.sort((a, b) => a.ts - b.ts);
}

/** Everything on the dashboard covers this window. */
export const WINDOW_DAYS = 14;

/* ------------------------------------------------------------------ *
 * Calculations. These shouldn't need to change.
 * ------------------------------------------------------------------ */

const HOUR = 3_600_000;

export function inWindow(events: StoredEvent[], now: number) {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - (WINDOW_DAYS - 1));
  return events.filter((e) => e.ts >= start.getTime());
}

function bySession(events: StoredEvent[]) {
  const sessions = new Map<string, StoredEvent[]>();
  for (const event of events) {
    const list = sessions.get(event.sessionId);
    if (list) list.push(event);
    else sessions.set(event.sessionId, [event]);
  }
  for (const list of sessions.values()) list.sort((a, b) => a.ts - b.ts);
  return sessions;
}

export const countSessions = (events: StoredEvent[]) =>
  new Set(events.map((e) => e.sessionId)).size;

export type TrafficPoint = { start: number; sessions: number; pageViews: number };
export type Traffic = { unit: "hour" | "day"; points: TrafficPoint[] };

/** Daily buckets, or hourly ones when all the activity is from the last day. */
export function traffic(events: StoredEvent[], now: number): Traffic {
  const earliest = events.reduce((min, e) => Math.min(min, e.ts), now);
  const unit = now - earliest < 12 * HOUR ? "hour" : "day";

  const floor = (ts: number) => {
    const d = new Date(ts);
    if (unit === "hour") d.setMinutes(0, 0, 0);
    else d.setHours(0, 0, 0, 0);
    return d.getTime();
  };

  const starts: number[] = [];
  const count = unit === "hour" ? 12 : WINDOW_DAYS;
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(floor(now));
    if (unit === "hour") d.setTime(d.getTime() - i * HOUR);
    else d.setDate(d.getDate() - i); // setDate stays correct across clock changes
    starts.push(d.getTime());
  }

  const buckets = new Map(starts.map((s) => [s, { sessions: new Set<string>(), pageViews: 0 }]));
  for (const event of events) {
    const bucket = buckets.get(floor(event.ts));
    if (!bucket) continue;
    bucket.sessions.add(event.sessionId);
    if (event.name === "page_view") bucket.pageViews++;
  }
  return {
    unit,
    points: starts.map((start) => {
      const b = buckets.get(start)!;
      return { start, sessions: b.sessions.size, pageViews: b.pageViews };
    }),
  };
}

export function eventsByName(events: StoredEvent[]) {
  const counts = new Map<string, number>();
  for (const { name } of events) counts.set(name, (counts.get(name) ?? 0) + 1);
  return [...counts]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

export type FunnelStep = {
  name: string;
  sessions: number;
  /** Share of the previous step, 0–1. Null for the first step or after an empty one. */
  fromPrevious: number | null;
  /** Share of the first step, 0–1. */
  fromStart: number | null;
};

/** Counts sessions that did each step after the one before it. */
export function funnel(events: StoredEvent[], steps: readonly string[] = FUNNEL): FunnelStep[] {
  const reached = steps.map(() => 0);
  for (const list of bySession(events).values()) {
    let step = 0;
    for (const event of list) {
      if (step < steps.length && event.name === steps[step]) {
        reached[step]++;
        step++;
      }
    }
  }
  return steps.map((name, i) => ({
    name,
    sessions: reached[i],
    fromPrevious: i === 0 || reached[i - 1] === 0 ? null : reached[i] / reached[i - 1],
    fromStart: reached[0] === 0 ? null : reached[i] / reached[0],
  }));
}

/** Median time from session start to the first event with `intent: true`. */
export function timeToIntent(events: StoredEvent[]) {
  const sessions = bySession(events);
  const times: number[] = [];
  for (const list of sessions.values()) {
    const first = list.find((e) => e.props.intent === true);
    if (first) times.push(first.msSinceSessionStart);
  }
  times.sort((a, b) => a - b);
  const mid = Math.floor(times.length / 2);
  const medianMs =
    times.length === 0
      ? null
      : times.length % 2
        ? times[mid]
        : (times[mid - 1] + times[mid]) / 2;
  return { medianMs, withIntent: times.length, total: sessions.size };
}

export function formatDuration(ms: number) {
  if (ms < 10_000) return `${(ms / 1000).toFixed(1)}s`;
  const seconds = Math.round(ms / 1000);
  if (seconds < 60) return `${seconds}s`;
  return `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
}

/** "cta_clicked" → "CTA clicked" */
export function humanize(name: string) {
  const words = name.replaceAll("_", " ").replace(/\bcta\b/, "CTA");
  return words.charAt(0).toUpperCase() + words.slice(1);
}
