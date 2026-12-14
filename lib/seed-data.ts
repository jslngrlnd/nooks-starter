import type { EventProps, StoredEvent } from "./events";
import { FUNNEL, WINDOW_DAYS } from "./metrics";

export const SEED_SESSIONS = 50;

const MINUTE = 60_000;
const DAY = 86_400_000;
const PATHS = ["/", "/", "/", "/design"];

/** Chance of going from one funnel step to the next. The last value repeats. */
const STEP_RATES = [0.74, 0.81, 0.62];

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
 * 50 fake sessions over the dashboard window, built from FUNNEL so they always
 * match the current product. Every event has `seeded: true`.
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

    let intentSent = false;
    const steps = FUNNEL[0] === "page_view" ? FUNNEL.slice(1) : FUNNEL;
    for (const [i, name] of steps.entries()) {
      if (random() > STEP_RATES[Math.min(i, STEP_RATES.length - 1)]) break;
      elapsed += skewed(i === 0 ? 16_000 : 28_000);
      add(name, intentSent ? {} : { intent: true });
      intentSent = true;
    }

    const extraViews = Math.floor(random() * 3);
    for (let v = 0; v < extraViews; v++) {
      elapsed += skewed(20_000);
      add("page_view", { path: PATHS[Math.floor(random() * PATHS.length)] });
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
