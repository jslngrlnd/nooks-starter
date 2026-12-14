/** The event shape shared by the client, the API, the seed script and the dashboard. */
export type EventProps = Record<string, string | number | boolean | null>;

export type EventInput = {
  name: string;
  props: EventProps;
  sessionId: string;
  /** Unix ms. */
  ts: number;
  msSinceSessionStart: number;
};

export type StoredEvent = EventInput & { id: string; seeded: boolean };

export type EventsResponse = {
  events: StoredEvent[];
  /** Where these events came from. "memory" does not survive a restart. */
  storage: "redis" | "memory";
  /** True when Redis is configured but failed, so we fell back to memory. */
  degraded: boolean;
};

export const LIMITS = {
  bodyBytes: 4096,
  propKeys: 20,
  propKeyLength: 64,
  propStringLength: 500,
  clockSkewMs: 5 * 60_000,
} as const;

const NAME = /^[a-z][a-z0-9_]{0,63}$/;
const SESSION_ID = /^[A-Za-z0-9_-]{8,64}$/;

type Result = { ok: true; event: EventInput } | { ok: false; error: string };
const fail = (error: string): Result => ({ ok: false, error });

/** Validates an untrusted body. The API is public, so nothing here is assumed. */
export function parseEvent(body: unknown, now: number): Result {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return fail("Body must be a JSON object.");
  }
  const { name, props = {}, sessionId, ts, msSinceSessionStart } = body as Record<string, unknown>;

  if (typeof name !== "string" || !NAME.test(name)) {
    return fail("name must be snake_case and 64 characters or fewer.");
  }
  if (typeof sessionId !== "string" || !SESSION_ID.test(sessionId)) {
    return fail("sessionId must be 8–64 letters, digits, - or _.");
  }
  if (typeof ts !== "number" || !Number.isFinite(ts)) {
    return fail("ts must be a number.");
  }
  if (
    typeof msSinceSessionStart !== "number" ||
    !Number.isFinite(msSinceSessionStart) ||
    msSinceSessionStart < 0
  ) {
    return fail("msSinceSessionStart must be a positive number.");
  }
  if (typeof props !== "object" || props === null || Array.isArray(props)) {
    return fail("props must be an object.");
  }
  const entries = Object.entries(props);
  if (entries.length > LIMITS.propKeys) {
    return fail(`props can have at most ${LIMITS.propKeys} keys.`);
  }
  for (const [key, value] of entries) {
    if (key.length > LIMITS.propKeyLength) return fail("A props key is too long.");
    if (typeof value === "string" && value.length > LIMITS.propStringLength) {
      return fail(`props.${key} is longer than ${LIMITS.propStringLength} characters.`);
    }
    if (value !== null && !["string", "number", "boolean"].includes(typeof value)) {
      return fail(`props.${key} must be a string, number, boolean or null.`);
    }
  }

  return {
    ok: true,
    event: {
      name,
      props: props as EventProps,
      sessionId,
      // A device with a wrong clock would distort the charts, so use ours instead.
      ts: Math.abs(ts - now) > LIMITS.clockSkewMs ? now : Math.round(ts),
      msSinceSessionStart: Math.round(msSinceSessionStart),
    },
  };
}
