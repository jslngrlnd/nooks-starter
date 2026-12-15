/** The prototype's clock is fixed at the start of Maya's break. Times are local, without a zone. */
export const NOW = "2026-12-15T15:30";

const DAY_MS = 86_400_000;

function daysFromToday(when: string) {
  const midnight = (value: string) => new Date(`${value.slice(0, 10)}T00:00`).getTime();
  return Math.round((midnight(when) - midnight(NOW)) / DAY_MS);
}

/** "tomorrow at 8:30 am", "Monday at 9:00 am" or "Jan 12 at 9:00 am" */
export function formatWhen(when: string) {
  const date = new Date(when);
  const time = date
    .toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })
    .toLowerCase();
  const days = daysFromToday(when);
  const day =
    days === 0
      ? "today"
      : days === 1
        ? "tomorrow"
        : days < 7
          ? date.toLocaleDateString("en-US", { weekday: "long" })
          : date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  return `${day} at ${time}`;
}

export const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** True when a time misses a deadline. Only for firm ones, so not "this week". */
export const missesDeadline = (when: string, dueInHours: number) =>
  dueInHours <= 24 && new Date(when).getTime() > new Date(NOW).getTime() + dueInHours * 3_600_000;

const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

/** Reads "tomorrow", "until Monday" or "today at 4:30" from a message. Null if there's no time in it. */
export function parseWhen(text: string, defaultTime: string): string | null {
  const lower = text.toLowerCase();
  const weekday = WEEKDAYS.findIndex((d) => lower.includes(d));
  const clock = lower.match(/\b(?:at|until|by|for)\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/);
  const now = new Date(NOW);

  let days: number | null = null;
  if (lower.includes("tomorrow")) days = 1;
  else if (lower.includes("next week")) days = (8 - now.getDay()) % 7 || 7;
  else if (weekday >= 0) days = (weekday - now.getDay() + 7) % 7 || 7;
  else if (lower.includes("today") || clock) days = 0;
  if (days === null) return null;

  let [hours, minutes] = defaultTime.split(":").map(Number);
  if (clock) {
    hours = Number(clock[1]) % 24;
    minutes = Number(clock[2] ?? 0);
    const afternoon = clock[3] === "pm" || (!clock[3] && hours < 7);
    if (afternoon && hours < 12) hours += 12;
    if (clock[3] === "am" && hours === 12) hours = 0;
  } else if (days === 0) {
    hours = 16;
    minutes = 30;
  }
  const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days, hours, minutes);
  if (date <= now) return null;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export const SEND_TIMES = ["2026-12-15T16:30", "2026-12-16T08:00", "2026-12-21T08:00"];
export const SNOOZE_TIMES = ["2026-12-16T08:30", "2026-12-15T16:30", "2026-12-21T08:30"];
