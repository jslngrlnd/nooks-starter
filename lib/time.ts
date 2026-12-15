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

export const SEND_TIMES = ["2026-12-15T16:30", "2026-12-16T08:00", "2026-12-21T08:00"];
export const SNOOZE_TIMES = ["2026-12-16T08:30", "2026-12-15T16:30", "2026-12-21T08:30"];
