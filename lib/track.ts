import type { EventInput, EventProps } from "./events";

const ID_KEY = "session_id";
const START_KEY = "session_start";

type Session = { id: string; start: number };
let cached: Session | null = null;
/** Keeps events sent in the same millisecond in order. */
let lastTs = 0;

function newId() {
  // randomUUID only exists on https and localhost, so keep a fallback.
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}

/** One anonymous session per browser tab. No cookies, nothing personal. */
function getSession(): Session {
  if (cached) return cached;
  let id: string | null = null;
  let start = 0;
  try {
    id = sessionStorage.getItem(ID_KEY);
    start = Number(sessionStorage.getItem(START_KEY));
  } catch {
    // Storage is blocked. The session then lasts until the page reloads.
  }
  if (!id || !start) {
    id = newId();
    start = Date.now();
    try {
      sessionStorage.setItem(ID_KEY, id);
      sessionStorage.setItem(START_KEY, String(start));
    } catch {}
  }
  cached = { id, start };
  return cached;
}

/**
 * Records a user action. Fire and forget: it never throws, and resolves to
 * false if the event could not be saved.
 *
 * Pass `intent: true` on the action that shows the user wants the product to do
 * something. The dashboard measures time-to-intent from the first one.
 *
 *   track("draft_approved", { intent: true, draftId: "d_12" })
 */
export async function track(name: string, props: EventProps = {}): Promise<boolean> {
  if (typeof window === "undefined") return false;
  try {
    const session = getSession();
    const ts = Math.max(Date.now(), lastTs + 1);
    lastTs = ts;
    const event: EventInput = {
      name,
      props,
      sessionId: session.id,
      ts,
      msSinceSessionStart: Math.max(0, ts - session.start),
    };
    const response = await fetch("/api/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(event),
      keepalive: true, // survives the user leaving the page
    });
    if (!response.ok && process.env.NODE_ENV === "development") {
      console.warn(`track("${name}") was rejected:`, await response.text());
    }
    return response.ok;
  } catch {
    return false;
  }
}
