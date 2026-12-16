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

/* ------------------------------------------------------------------ *
 * EDIT THIS PART FOR EACH PRODUCT, then run `npm run seed`.
 * ------------------------------------------------------------------ */

/** The first group of approvals has to be decided within this time. */
const PRIORITY_LIMIT_MS = 10 * 60_000;

const ratio = (part: number, whole: number) =>
  whole === 0 ? "–" : `${Math.round((part / whole) * 100)}%`;

/** Approvals that stood, sent now or scheduled. An undo cancels the decision before it. */
function approved(events: StoredEvent[]) {
  const latest = new Map<string, StoredEvent>();
  for (const e of events) {
    const key = `${e.sessionId}:${e.props.id}`;
    if (e.name === "approval_decided") latest.set(key, e);
    else if (e.name === "decision_undone") latest.delete(key);
  }
  return [...latest.values()].filter(
    (e) => e.props.decision === "approved" || e.props.decision === "scheduled",
  );
}

/** Funnel steps, in order. These are event names passed to track(). */
export const FUNNEL: readonly string[] = [
  "page_view",
  "welcome_viewed",
  "approval_decided",
  "priority_cleared",
];

/** The one big number. `compute` returns null when there's nothing to show yet. */
export const NORTH_STAR: {
  label: string;
  description: string;
  compute: (events: StoredEvent[]) => number | null;
  format: (value: number) => string;
} = {
  label: "Priorities cleared in 10 minutes",
  description:
    "Sessions where every “Needs your judgment” approval was decided within 10 minutes.",
  compute: (events) => {
    const viewed = new Set(events.filter((e) => e.name === "welcome_viewed").map((e) => e.sessionId));
    if (viewed.size === 0) return null;
    const cleared = new Set<string>();
    for (const e of events) {
      if (!viewed.has(e.sessionId)) continue;
      if (e.name === "priority_cleared" && e.msSinceSessionStart <= PRIORITY_LIMIT_MS) {
        cleared.add(e.sessionId);
      } else if (e.name === "decision_undone" &&
        e.props.group === "judgment" &&
        e.props.reopened !== false
      ) {
        cleared.delete(e.sessionId);
      }
    }
    return cleared.size / viewed.size;
  },
  format: (value) => `${Math.round(value * 100)}%`,
};

/** Label for the median time to the first event with `intent: true`. */
export const INTENT_LABEL = "Median time to first decision";

/**
 * Input metrics, shown as a row of up to 3 numbers under the North Star.
 * Add `guardrail: "Guardrail: aim for under 10%"` and return `warn: true`
 * for a metric that should stay low.
 */
export const INPUT_METRICS: Metric[] = [
  {
    label: "Flags approved unread",
    guardrail: "Guardrail: aim for under 10%",
    compute: (events) => {
      const flagged = approved(events).filter((e) => e.props.flagged === true);
      const unread = flagged.filter((e) => e.props.flagChecked !== true).length;
      return {
        value: ratio(unread, flagged.length),
        detail: `${unread} of ${flagged.length} flagged approvals`,
        warn: flagged.length > 0 && unread / flagged.length >= 0.1,
      };
    },
  },
  {
    label: "Edited before approval",
    compute: (events) => {
      const all = approved(events);
      const edited = all.filter((e) => e.props.edited === true).length;
      return { value: ratio(edited, all.length), detail: `${edited} of ${all.length} approved items` };
    },
  },
  {
    label: "Chat requests that worked",
    compute: (events) => {
      const sent = events.filter((e) => e.name === "chat_message_sent").length;
      const applied = events.filter((e) => e.name === "chat_command_applied").length;
      return { value: ratio(applied, sent), detail: `${applied} of ${sent} messages changed the list` };
    },
  },
];

/**
 * Breakdowns, each shown as a table with bars, such as "rejects by reason".
 * `share` is the bar length from 0 to 1.
 */
export const BREAKDOWNS: Breakdown[] = [
  {
    title: "Where Maya decides",
    description: "The welcome earns its place if most decisions happen there, without opening the full list.",
    columns: ["How", "Decisions", "Of all decisions"],
    rows: (events) => {
      const all = events.filter((e) => e.name === "approval_decided");
      const row = (key: string, label: string, match: (e: StoredEvent) => boolean) => {
        const count = all.filter(match).length;
        return {
          key,
          label,
          share: all.length === 0 ? 0 : count / all.length,
          value: String(count),
          extra: ratio(count, all.length),
        };
      };
      const welcome = (e: StoredEvent) => e.props.place === "welcome";
      return [
        row("voice", "Welcome, by voice", (e) => welcome(e) && e.props.via === "voice"),
        row("typed", "Welcome, by typing", (e) => welcome(e) && e.props.via === "typed"),
        row("click", "Welcome, by clicking", (e) => welcome(e) && e.props.via !== "voice" && e.props.via !== "typed"),
        row("inbox", "Full list", (e) => !welcome(e)),
      ];
    },
  },
  {
    title: "Relay’s suggestions",
    description: "How many Maya accepted. If most are dismissed, Relay is adding noise.",
    columns: ["Outcome", "Count", "Of all shown"],
    rows: (events) => {
      const count = (name: string) => events.filter((e) => e.name === name).length;
      const shown = count("suggestion_shown");
      const row = (label: string, name: string) => ({
        key: name,
        label,
        share: shown === 0 ? 0 : Math.min(count(name) / shown, 1),
        value: count(name).toLocaleString("en-US"),
        extra: ratio(count(name), shown),
      });
      return [
        row("Shown", "suggestion_shown"),
        row("Accepted", "suggestion_accepted"),
        row("Dismissed", "suggestion_dismissed"),
      ];
    },
  },
];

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
