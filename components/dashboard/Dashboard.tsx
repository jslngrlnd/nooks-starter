"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { StoredEvent } from "@/lib/events";
import {
  BREAKDOWNS,
  countSessions,
  eventsByName,
  formatDuration,
  funnel,
  humanize,
  INPUT_METRICS,
  INTENT_LABEL,
  inWindow,
  NORTH_STAR,
  timeToIntent,
  traffic,
  WINDOW_DAYS,
} from "@/lib/metrics";
import { BarRows } from "./BarRows";
import { TrafficChart } from "./TrafficChart";
import { useEvents } from "./useEvents";

/** Remembered per browser, so seeded data stays off once you turn it off. */
const SEEDED_KEY = "dashboard:include-seeded";

const percent = (share: number) => `${Math.round(share * 100)}%`;

export function Dashboard() {
  const { data, loadedAt, failed, retry } = useEvents();
  const [includeSeeded, setIncludeSeeded] = useState(true);

  useEffect(() => {
    // Read after mount so the server and first client render match.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (localStorage.getItem(SEEDED_KEY) === "off") setIncludeSeeded(false);
  }, []);

  function toggleSeeded() {
    const next = !includeSeeded;
    setIncludeSeeded(next);
    try {
      localStorage.setItem(SEEDED_KEY, next ? "on" : "off");
    } catch {
      // Private mode: the switch still works for this visit.
    }
  }

  const events = useMemo(() => {
    const recent = inWindow(data?.events ?? [], loadedAt);
    return includeSeeded ? recent : recent.filter((e) => !e.seeded);
  }, [data, loadedAt, includeSeeded]);

  const hasSeeded = events.some((e) => e.seeded);

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
          <p className="mt-1 text-sm text-muted">Last {WINDOW_DAYS} days</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {hasSeeded && (
            <span className="rounded-full bg-notice px-3 py-1 text-sm font-medium text-notice-ink">
              Includes seeded data
            </span>
          )}
          <SeededSwitch on={includeSeeded} onToggle={toggleSeeded} />
        </div>
      </div>

      {data && failed && (
        <Notice>Couldn’t refresh. These are the last numbers we loaded. Trying again.</Notice>
      )}
      {data?.storage === "memory" && (
        <Notice>
          {data.degraded ? "The event database isn’t responding. " : "No event database is connected. "}
          Live events are in temporary storage and can disappear.
        </Notice>
      )}

      <div className="mt-6">
        {data ? (
          events.length > 0 ? (
            <Report events={events} now={loadedAt} />
          ) : (
            <Empty includeSeeded={includeSeeded} />
          )
        ) : failed ? (
          <div role="alert" className="rounded-xl border border-line bg-surface px-6 py-16 text-center">
            <h2 className="font-medium">The dashboard couldn’t load</h2>
            <p className="mt-1 text-sm text-muted">The events API didn’t respond.</p>
            <button
              type="button"
              onClick={() => void retry()}
              className="mt-5 rounded-lg bg-ink px-4 py-2 text-sm font-medium text-page hover:opacity-85"
            >
              Try again
            </button>
          </div>
        ) : (
          <Loading />
        )}
      </div>
    </>
  );
}

function Report({ events, now }: { events: StoredEvent[]; now: number }) {
  const steps = funnel(events);
  const intent = timeToIntent(events);
  const names = eventsByName(events);
  const northStar = NORTH_STAR.compute(events);

  const panels: React.ReactNode[] = [
    <section key="funnel" className="p-6">
      <h2 className="text-sm font-medium">Funnel</h2>
      <p className="mt-1 text-sm text-muted">Sessions that reached each step, in order</p>
      <BarRows
        columns={["Step", "Sessions", "From last step"]}
        rows={steps.map((step) => ({
          key: step.name,
          label: humanize(step.name),
          share: step.fromStart ?? 0,
          value: step.sessions.toLocaleString("en-US"),
          extra: step.fromPrevious === null ? "–" : percent(step.fromPrevious),
        }))}
      />
      <p className="mt-4 text-sm text-muted">
        {steps.at(-1)?.fromStart != null &&
          `${percent(steps.at(-1)!.fromStart!)} of sessions made it from first step to last.`}
      </p>
    </section>,
    ...BREAKDOWNS.map((b) => (
      <section key={b.title} className="p-6">
        <h2 className="text-sm font-medium">{b.title}</h2>
        <p className="mt-1 text-sm text-muted">{b.description}</p>
        <BarRows columns={b.columns} rows={b.rows(events)} />
      </section>
    )),
    <section key="events" className="p-6">
      <h2 className="text-sm font-medium">Events by name</h2>
      <p className="mt-1 text-sm text-muted">{events.length.toLocaleString("en-US")} events in total</p>
      <BarRows
        columns={["Event", "Count"]}
        rows={names.map(({ name, count }) => ({
          key: name,
          label: name,
          mono: true,
          share: count / names[0].count,
          value: count.toLocaleString("en-US"),
        }))}
      />
    </section>,
  ];
  const pairs = Array.from({ length: Math.ceil(panels.length / 2) }, (_, i) => panels.slice(i * 2, i * 2 + 2));

  return (
    <div className="divide-y divide-line rounded-xl border border-line bg-surface">
      <div className="grid divide-y divide-line md:grid-cols-[1.6fr_1fr_1fr] md:divide-x md:divide-y-0">
        <section className="p-6">
          <h2 className="text-sm font-medium">
            <span className="text-muted">North Star · </span>
            {NORTH_STAR.label}
          </h2>
          <p className="mt-2 text-7xl font-semibold tracking-tight">
            {northStar === null ? "–" : NORTH_STAR.format(northStar)}
          </p>
          <p className="mt-3 text-sm text-muted">{NORTH_STAR.description}</p>
        </section>
        <Stat
          label={INTENT_LABEL}
          value={intent.medianMs === null ? "–" : formatDuration(intent.medianMs)}
          detail={`${intent.withIntent} of ${intent.total} sessions got there`}
        />
        <Stat
          label="Sessions"
          value={countSessions(events).toLocaleString("en-US")}
          detail={`${events
            .filter((e) => e.name === "page_view")
            .length.toLocaleString("en-US")} page views`}
        />
      </div>

      {INPUT_METRICS.length > 0 && (
        <div className="grid divide-y divide-line sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          {INPUT_METRICS.map((m) => {
            const result = m.compute(events);
            return (
              <Stat
                key={m.label}
                label={m.label}
                tag={m.guardrail}
                warn={result.warn}
                value={result.value}
                detail={result.detail}
              />
            );
          })}
        </div>
      )}

      <section className="p-6">
        <TrafficChart traffic={traffic(events, now)} />
      </section>

      {pairs.map((pair, i) => (
        <div key={i} className="grid divide-y divide-line md:grid-cols-2 md:divide-x md:divide-y-0">
          {pair}
        </div>
      ))}
    </div>
  );
}

function Stat({
  label,
  value,
  detail,
  tag,
  warn,
}: {
  label: string;
  value: string;
  detail: string;
  tag?: string;
  warn?: boolean;
}) {
  return (
    <section className="flex flex-col p-6">
      <h2 className="text-sm font-medium">{label}</h2>
      {tag && <p className="mt-0.5 text-xs text-muted">{tag}</p>}
      <p className="mt-2 flex items-baseline gap-2 text-3xl font-semibold tracking-tight">
        {value}
        {warn && (
          <span className="text-sm font-medium tracking-normal text-danger">
            <span aria-hidden>▲ </span>Above target
          </span>
        )}
      </p>
      <p className="mt-auto pt-3 text-sm text-muted">{detail}</p>
    </section>
  );
}

function SeededSwitch({ on, onToggle }: { on: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={onToggle}
      className="flex items-center gap-2.5 rounded-lg border border-line bg-surface py-1.5 pr-3 pl-2 text-sm hover:bg-page"
    >
      <span
        aria-hidden
        className={`relative h-5 w-9 rounded-full transition-colors ${on ? "bg-ink" : "bg-axis"}`}
      >
        <span
          className={`absolute top-0.5 size-4 rounded-full bg-surface shadow transition-[left] ${
            on ? "left-[18px]" : "left-0.5"
          }`}
        />
      </span>
      Seeded data
      <span className="w-6 text-left text-muted">{on ? "On" : "Off"}</span>
    </button>
  );
}

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <p role="status" className="mt-4 rounded-lg bg-notice px-4 py-2.5 text-sm text-notice-ink">
      {children}
    </p>
  );
}

function Empty({ includeSeeded }: { includeSeeded: boolean }) {
  return (
    <div className="rounded-xl border border-line bg-surface px-6 py-16 text-center">
      <h2 className="font-medium">No live events yet</h2>
      <p className="mt-1 text-sm text-muted">
        <Link href="/" className="text-ink underline underline-offset-4">
          Use the app
        </Link>{" "}
        and events show up here within 5 seconds.
        {includeSeeded && (
          <>
            {" "}
            To add sample sessions, run <code className="font-mono">npm run seed</code>.
          </>
        )}
      </p>
    </div>
  );
}

function Loading() {
  return (
    <div
      role="status"
      className="divide-y divide-line rounded-xl border border-line bg-surface motion-safe:animate-pulse"
    >
      <span className="sr-only">Loading the dashboard</span>
      <div className="p-6">
        <div className="h-4 w-32 rounded bg-line" />
        <div className="mt-4 h-16 w-40 rounded bg-line" />
      </div>
      <div className="p-6">
        <div className="h-4 w-24 rounded bg-line" />
        <div className="mt-4 h-52 rounded bg-line" />
      </div>
    </div>
  );
}
