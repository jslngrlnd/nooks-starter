import type { EventProps, StoredEvent } from "./events";
import { WINDOW_DAYS } from "./metrics";

export const SEED_SESSIONS = 50;

const MINUTE = 60_000;
const DAY = 86_400_000;

/** The 20 approvals in the queue, by risk group. Anything flagged is never routine. */
const QUEUE = [
  ...group("judgment", 5, 3),
  ...group("check", 7, 2),
  ...group("routine", 8, 0),
];

function group(name: string, count: number, flagged: number) {
  return Array.from({ length: count }, (_, i) => ({ group: name, flagged: i < flagged }));
}

/** Small seeded random generator, so every run produces the same shape of data. */
function mulberry32(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * 50 fake sessions over the dashboard window, using the same events and props as
 * the app (see "Success metrics" in docs/design.md). Every event has `seeded: true`.
 */
export function generateSeedEvents(now: number): StoredEvent[] {
  const random = mulberry32(42);
  const between = (min: number, max: number) => min + random() * (max - min);
  // Skewed like real waiting times: most are short, a few are long.
  const skewed = (median: number) => median * Math.exp((random() + random() + random() - 1.5) * 1.5);

  const events: StoredEvent[] = [];

  for (let s = 1; s <= SEED_SESSIONS; s++) {
    const start = pickStart();
    const sessionId = `seed-session-${String(s).padStart(2, "0")}`;
    let elapsed = 0;

    const add = (name: string, props: EventProps) => {
      events.push({
        id: `seed-event-${events.length + 1}`,
        name,
        props,
        sessionId,
        ts: start + Math.round(elapsed),
        msSinceSessionStart: Math.round(elapsed),
        seeded: true,
      });
    };

    add("page_view", { path: "/" });

    if (random() < 0.94) {
      elapsed += between(400, 1800);
      add("welcome_viewed", { count: QUEUE.length });
      if (random() < 0.87) reviewQueue();
    }

    function reviewQueue() {
      // Some breaks end early, so the rep stops partway down the list.
      const stopAfter = random() < 0.72 ? Math.round(between(5, 20)) : Math.round(between(1, 5));
      elapsed += skewed(9_000);
      // Most reps answer from the welcome. The rest open the full list.
      const place = random() < 0.68 ? "welcome" : "inbox";
      const voice = place === "welcome" && random() < 0.3;
      if (place === "inbox") add("view_all_opened", { count: QUEUE.length });
      if (voice) {
        add("voice_started", {});
        if (random() < 0.12) add("voice_failed", { reason: "blocked" });
        else add("voice_finished", {});
      }
      const howDecided = () => (voice && random() < 0.8 ? "voice" : place === "welcome" && random() < 0.35 ? "typed" : "click");
      for (const [i, item] of QUEUE.slice(0, stopAfter).entries()) {
        const id = `approval-${i + 1}`;
        const flagChecked = item.flagged && random() < 0.93;
        const roll = random();
        const isCrm = i % 3 === 2;
        const decision =
          roll < 0.64 ? "approved" : roll < 0.74 ? (isCrm ? "approved" : "scheduled") : roll < 0.9 ? "snoozed" : "rejected";
        const edited = (decision === "approved" || decision === "scheduled") && random() < (item.group === "judgment" ? 0.4 : 0.1);

        if (flagChecked) {
          elapsed += skewed(6_000);
          add("flag_opened", { id });
        }
        if (edited) {
          elapsed += skewed(35_000);
          add("draft_edited", { id });
        }
        // Every third approval is a CRM update, decided field by field.
        if (isCrm && decision !== "snoozed") {
          elapsed += skewed(5_000);
          add("field_decided", { id, accepted: decision === "approved" });
        }
        elapsed += skewed(item.group === "judgment" ? 40_000 : item.group === "check" ? 14_000 : 4_000);
        const decided = {
          id,
          intent: true,
          decision,
          place,
          via: howDecided(),
          group: item.group,
          flagged: item.flagged,
          flagChecked,
          edited,
        };
        add("approval_decided", decided);
        if (random() < 0.04) {
          elapsed += skewed(3_000);
          add("decision_undone", { id, group: item.group, reopened: true });
          elapsed += skewed(8_000);
          add("approval_decided", decided);
        }
        if (QUEUE[i + 1]?.group !== "judgment" && item.group === "judgment") {
          add("priority_cleared", {});
        }
        if (random() < 0.07) {
          elapsed += skewed(12_000);
          add("chat_message_sent", {});
          if (random() < 0.15) add("rule_saved", {});
          if (random() < 0.82) add("chat_command_applied", {});
        }
      }
      for (let n = Math.floor(random() * 3); n > 0; n--) {
        elapsed += skewed(5_000);
        add("suggestion_shown", {});
        const answer = random();
        if (answer < 0.58) add("suggestion_accepted", {});
        else if (answer < 0.8) add("suggestion_dismissed", {});
      }
      if (place === "inbox" && random() < 0.7) {
        elapsed += skewed(6_000);
        add("view_opened", { view: random() < 0.7 ? "later" : "done" });
      }
    }

    const extraViews = Math.floor(random() * 3);
    for (let v = 0; v < extraViews; v++) {
      elapsed += skewed(20_000);
      add("page_view", { path: "/" });
    }
  }

  return events.sort((a, b) => a.ts - b.ts);

  /** Mostly weekday working hours, a bit busier recently, never in the future. */
  function pickStart(): number {
    for (let attempt = 0; attempt < 50; attempt++) {
      const daysAgo = Math.floor(Math.pow(random(), 1.3) * (WINDOW_DAYS - 1));
      const day = new Date(now - daysAgo * DAY);
      const weekend = day.getDay() === 0 || day.getDay() === 6;
      if (weekend && random() > 0.15) continue;
      day.setHours(8, 0, 0, 0);
      const start = day.getTime() + between(0, 10 * 60) * MINUTE;
      if (start < now - 15 * MINUTE) return Math.round(start);
    }
    return Math.round(now - between(1, 3) * DAY);
  }
}
