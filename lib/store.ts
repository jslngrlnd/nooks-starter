import { Redis } from "@upstash/redis";
import type { EventInput, EventsResponse, StoredEvent } from "./events";
import { generateSeedEvents } from "./seed-data";

/** Newest events win. Keeps reads fast and storage inside the free tier. */
const MAX_LIVE_EVENTS = 5000;
const LIVE_KEY = "events:live";
const SEEDED_KEY = "events:seeded";

// Vercel's Upstash integration may set either pair of names, so accept both.
const url = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL;
const token = process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN;

const redis =
  url && token
    ? new Redis({ url, token, retry: { retries: 1 }, signal: () => AbortSignal.timeout(2500) })
    : null;

export const hasRedis = redis !== null;

// On globalThis so hot reloads in dev don't wipe it.
const globalStore = globalThis as unknown as { __events?: StoredEvent[] };
const memory = (globalStore.__events ??= []);

// Without Redis, the dashboard still opens with the seeded sessions in it.
const startedAt = Date.now();

function pushToMemory(event: StoredEvent) {
  memory.push(event);
  if (memory.length > MAX_LIVE_EVENTS) memory.splice(0, memory.length - MAX_LIVE_EVENTS);
}

/** Never throws: if Redis is down the event goes to memory and the app carries on. */
export async function addLiveEvent(input: EventInput): Promise<{ storage: "redis" | "memory" }> {
  const event: StoredEvent = { ...input, id: crypto.randomUUID(), seeded: false };
  if (redis) {
    try {
      await redis
        .pipeline()
        .lpush(LIVE_KEY, event)
        .ltrim(LIVE_KEY, 0, MAX_LIVE_EVENTS - 1)
        .exec();
      return { storage: "redis" };
    } catch (error) {
      console.error("Redis write failed, using memory:", error);
    }
  }
  pushToMemory(event);
  return { storage: "memory" };
}

export async function readEvents(): Promise<EventsResponse> {
  if (redis) {
    try {
      const [live, seeded] = await Promise.all([
        redis.lrange<StoredEvent>(LIVE_KEY, 0, -1),
        redis.get<StoredEvent[]>(SEEDED_KEY),
      ]);
      const events = [...(seeded ?? []), ...live].sort((a, b) => a.ts - b.ts);
      return { events, storage: "redis", degraded: false };
    } catch (error) {
      console.error("Redis read failed, using memory:", error);
    }
  }
  return {
    events: [...generateSeedEvents(startedAt), ...memory].sort((a, b) => a.ts - b.ts),
    storage: "memory",
    degraded: redis !== null,
  };
}

/** For scripts/seed.ts only. Seeded events live under their own key. */
export async function replaceSeeded(events: StoredEvent[]) {
  if (!redis) throw new Error("Redis is not configured.");
  if (events.length === 0) await redis.del(SEEDED_KEY);
  else await redis.set(SEEDED_KEY, events);
}

/** For scripts/seed.ts only. Deletes every real event. */
export async function clearLive() {
  if (!redis) throw new Error("Redis is not configured.");
  await redis.del(LIVE_KEY);
}
