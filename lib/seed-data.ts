import { REJECT_REASONS } from "../components/queue/decisions";
import { CATEGORY_ORDER, type Category, DRAFTS } from "./data";
import type { EventProps, StoredEvent } from "./events";
import { WINDOW_DAYS } from "./metrics";

export const SEED_SESSIONS = 50;

const MINUTE = 60_000;
const DAY = 86_400_000;

/* ------------------------------------------------------------------ *
 * REWRITE THIS PART FOR EACH PRODUCT. It should emit the same events,
 * with the same props, as the real app.
 * ------------------------------------------------------------------ */

/** Same order as the queue: grouped by email type. */
const QUEUE = CATEGORY_ORDER.flatMap((c) => DRAFTS.filter((d) => d.category === c));

/** Chance a draft of each type is approved without edits. Job change is the most reliable. */
const UNEDITED: Record<Category, number> = {
  job_change: 0.93,
  funding: 0.74,
  pricing_visit: 0.84,
  event_followup: 0.62,
};

/** Reject reasons, weighted: wrong facts are the most common. */
const REASON_WEIGHTS = [0.4, 0.25, 0.2, 0.15];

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
 * 50 fake morning review sessions over the dashboard window. Some reps clear
 * all 40 drafts, some stop part way, a few bounce. Every event has `seeded: true`.
 */
export function generateSeedEvents(now: number): StoredEvent[] {
  const random = mulberry32(42);
  const between = (min: number, max: number) => min + random() * (max - min);
  // Skewed like real waiting times: most are short, a few are long.
  const skewed = (median: number) => median * Math.exp((random() + random() + random() - 1.5) * 1.5);
  const pick = (weights: number[]) => {
    let r = random();
    for (const [i, w] of weights.entries()) if ((r -= w) < 0) return i;
    return weights.length - 1;
  };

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
    if (random() < 0.08) continue; // bounced

    const clears = random() < 0.3;
    const reviewCount = clears ? QUEUE.length : Math.round(between(3, 24));
    let approved = 0;
    let rejected = 0;
    const decisionStart = elapsed;

    for (const draft of QUEUE.slice(0, reviewCount)) {
      elapsed += navigate();
      add("draft_viewed", { draftId: draft.id, category: draft.category });
      // About 1 in 16 approvals is a rubber stamp under 3 seconds.
      const rushed = random() < 0.06;
      const msOnDraft = Math.round(rushed ? between(700, 2900) : Math.max(3000, skewed(11_000)));
      elapsed += msOnDraft;
      const props = { draftId: draft.id, category: draft.category, msOnDraft };

      if (rushed || random() < UNEDITED[draft.category]) {
        add("draft_approved", { ...props, edited: false, ...(approved === 0 ? { intent: true } : {}) });
        approved++;
      } else if (random() < 0.55) {
        elapsed += skewed(25_000); // time spent editing
        add("draft_approved", { ...props, edited: true, ...(approved === 0 ? { intent: true } : {}) });
        approved++;
      } else {
        add("draft_rejected", { ...props, reason: REJECT_REASONS[pick(REASON_WEIGHTS)].value });
        rejected++;
      }
    }

    if (clears) {
      add("queue_cleared", { approved, rejected, msTotal: Math.round(elapsed - decisionStart) });
      if (random() < 0.35) {
        elapsed += skewed(8_000);
        add("autosend_enabled", { category: "job_change", rate: 0.92, reviewed: 20 });
      }
    }
  }

  return events.sort((a, b) => a.ts - b.ts);

  /** Moving to the next draft takes a moment. */
  function navigate() {
    return between(300, 1200);
  }

  /** Mostly weekday mornings, a bit busier recently, never in the future. */
  function pickStart(): number {
    for (let attempt = 0; attempt < 50; attempt++) {
      const daysAgo = Math.floor(Math.pow(random(), 1.3) * (WINDOW_DAYS - 1));
      const day = new Date(now - daysAgo * DAY);
      const weekend = day.getDay() === 0 || day.getDay() === 6;
      if (weekend && random() > 0.15) continue;
      day.setHours(8, 30, 0, 0);
      const start = day.getTime() + between(0, 90) * MINUTE;
      if (start < now - 60 * MINUTE) return Math.round(start);
    }
    return Math.round(now - between(1, 3) * DAY);
  }
}
