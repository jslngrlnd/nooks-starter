"use client";

import { useEffect, useRef, useState } from "react";
import type { Traffic, TrafficPoint } from "@/lib/metrics";

const HEIGHT = 240;
const PAD = { top: 12, right: 12, bottom: 28, left: 36 };

const SERIES = [
  { key: "pageViews", label: "Page views", color: "var(--accent)" },
  { key: "sessions", label: "Sessions", color: "var(--series-2)" },
] as const;

/** Rounds the top of the axis up to a clean number with whole-number ticks. */
function axisTicks(max: number) {
  const rough = Math.max(1, max / 4);
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 5, 10].map((m) => m * magnitude).find((s) => s >= rough)!;
  const count = Math.max(1, Math.ceil(max / step));
  return Array.from({ length: count + 1 }, (_, i) => i * step);
}

export function TrafficChart({ traffic }: { traffic: Traffic }) {
  const { points, unit } = traffic;
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [active, setActive] = useState<number | null>(null);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    if (box.current) observer.observe(box.current);
    return () => observer.disconnect();
  }, []);

  const label = (point: TrafficPoint) =>
    new Date(point.start).toLocaleString(
      "en-US",
      unit === "hour" ? { hour: "numeric" } : { month: "short", day: "numeric" },
    );

  const ticks = axisTicks(Math.max(...points.map((p) => Math.max(p.pageViews, p.sessions))));
  const top = ticks.at(-1)!;
  const plotWidth = Math.max(0, width - PAD.left - PAD.right);
  const plotHeight = HEIGHT - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (i / (points.length - 1)) * plotWidth;
  const y = (value: number) => PAD.top + plotHeight - (value / top) * plotHeight;

  // Count back from the newest point so its label always shows.
  const labelEvery = Math.max(1, Math.ceil(points.length / Math.max(1, plotWidth / 64)));
  const showsLabel = (i: number) => (points.length - 1 - i) % labelEvery === 0;

  const current = active === null ? null : points[active];

  function moveTo(clientX: number) {
    const left = box.current?.getBoundingClientRect().left ?? 0;
    const i = Math.round(((clientX - left - PAD.left) / plotWidth) * (points.length - 1));
    setActive(Math.min(points.length - 1, Math.max(0, i)));
  }

  function handleKey(event: React.KeyboardEvent) {
    const last = points.length - 1;
    const from = active ?? last;
    const next = {
      ArrowLeft: Math.max(0, from - 1),
      ArrowRight: Math.min(last, from + 1),
      Home: 0,
      End: last,
    }[event.key];
    if (next === undefined) {
      if (event.key === "Escape") setActive(null);
      return;
    }
    event.preventDefault();
    setActive(next);
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <h2 className="text-sm font-medium">
          Traffic by {unit}
          {unit === "hour" && <span className="font-normal text-muted">, last 12 hours</span>}
        </h2>
        <ul className="flex gap-4 text-sm text-muted">
          {SERIES.map((s) => (
            <li key={s.key} className="flex items-center gap-2">
              <span aria-hidden className="h-0.5 w-4 rounded" style={{ background: s.color }} />
              {s.label}
            </li>
          ))}
        </ul>
      </div>

      <div
        ref={box}
        tabIndex={0}
        role="group"
        aria-label={`Sessions and page views by ${unit}. Use the left and right arrow keys to read each one.`}
        className="relative mt-4 touch-pan-y rounded"
        style={{ height: HEIGHT }}
        onPointerMove={(e) => moveTo(e.clientX)}
        onPointerDown={(e) => moveTo(e.clientX)}
        onPointerLeave={() => setActive(null)}
        onFocus={(e) => e.target.matches(":focus-visible") && setActive(points.length - 1)}
        onBlur={() => setActive(null)}
        onKeyDown={handleKey}
      >
        {width > 0 && (
          <svg width={width} height={HEIGHT} aria-hidden className="block">
            {ticks.map((tick) => (
              <g key={tick}>
                <line
                  x1={PAD.left}
                  x2={width - PAD.right}
                  y1={y(tick)}
                  y2={y(tick)}
                  stroke={tick === 0 ? "var(--axis)" : "var(--line)"}
                />
                <text
                  x={PAD.left - 10}
                  y={y(tick)}
                  dy="0.35em"
                  textAnchor="end"
                  className="fill-muted text-xs tabular-nums"
                >
                  {tick.toLocaleString("en-US")}
                </text>
              </g>
            ))}
            {points.map(
              (point, i) =>
                showsLabel(i) && (
                  <text
                    key={point.start}
                    x={x(i)}
                    y={HEIGHT - 6}
                    textAnchor={i === points.length - 1 ? "end" : i === 0 ? "start" : "middle"}
                    className="fill-muted text-xs"
                  >
                    {label(point)}
                  </text>
                ),
            )}
            {active !== null && (
              <line
                x1={x(active)}
                x2={x(active)}
                y1={PAD.top}
                y2={PAD.top + plotHeight}
                stroke="var(--axis)"
              />
            )}
            {SERIES.map((s) => (
              <g key={s.key}>
                <polyline
                  points={points.map((p, i) => `${x(i)},${y(p[s.key])}`).join(" ")}
                  fill="none"
                  stroke={s.color}
                  strokeWidth={2}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
                <circle
                  cx={x(active ?? points.length - 1)}
                  cy={y((current ?? points.at(-1)!)[s.key])}
                  r={4}
                  fill={s.color}
                  stroke="var(--surface)"
                  strokeWidth={2}
                />
              </g>
            ))}
          </svg>
        )}
        {current && active !== null && (
          <div
            role="status"
            className="pointer-events-none absolute top-2 z-10 rounded-lg border border-line bg-surface px-3 py-2 text-sm whitespace-nowrap shadow-sm"
            style={
              active < points.length / 2
                ? { left: x(active) + 12 }
                : { right: width - x(active) + 12 }
            }
          >
            <p className="text-muted">{label(current)}</p>
            {SERIES.map((s) => (
              <p key={s.key} className="mt-0.5 flex items-center gap-2">
                <span aria-hidden className="h-0.5 w-3 rounded" style={{ background: s.color }} />
                <span className="font-medium tabular-nums">{current[s.key]}</span>
                <span className="text-muted">{s.label.toLowerCase()}</span>
              </p>
            ))}
          </div>
        )}
      </div>

      <details className="mt-3 text-sm">
        <summary className="w-fit cursor-pointer rounded text-muted hover:text-ink">
          View as table
        </summary>
        <table className="mt-3 w-full max-w-md">
          <thead>
            <tr className="text-muted">
              <th scope="col" className="py-1 text-left font-normal">
                {unit === "hour" ? "Hour" : "Day"}
              </th>
              {SERIES.map((s) => (
                <th key={s.key} scope="col" className="py-1 text-right font-normal">
                  {s.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {points.map((point) => (
              <tr key={point.start} className="border-t border-line">
                <th scope="row" className="py-1 text-left font-normal">
                  {label(point)}
                </th>
                {SERIES.map((s) => (
                  <td key={s.key} className="py-1 text-right tabular-nums">
                    {point[s.key]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </>
  );
}
