"use client";

import { useEffect } from "react";
import { APPROVALS, GROUPS, NEXT_CALL } from "@/lib/data";
import { track } from "@/lib/track";
import { Row } from "./Row";

/** How long the list has to be on screen before it counts as seen. */
const VIEWED_AFTER_MS = 1000;

export function Queue() {
  useEffect(() => {
    const timer = setTimeout(
      () => void track("queue_viewed", { count: APPROVALS.length }),
      VIEWED_AFTER_MS,
    );
    return () => clearTimeout(timer);
  }, []);

  const urgent = APPROVALS.filter((a) => a.group === "judgment").length;

  return (
    <div className="max-w-[46rem]">
      <header>
        <h1 className="text-[2rem] leading-tight font-semibold tracking-[-0.022em]">
          {urgent} of {APPROVALS.length} approvals need your judgment
        </h1>
        <p className="mt-2 text-muted">
          Your next call is {NEXT_CALL.company} at {NEXT_CALL.time}, and{" "}
          <a
            href={`#${NEXT_CALL.approvalId}`}
            className="font-medium text-accent underline decoration-accent/40 underline-offset-4 hover:decoration-accent"
          >
            its agenda hasn’t gone out
          </a>
          .
        </p>
      </header>

      {GROUPS.map((group) => {
        const items = APPROVALS.filter((a) => a.group === group.id);
        const main = group.id === "judgment";
        return (
          <section key={group.id} aria-labelledby={`group-${group.id}`} className={main ? "mt-8" : "mt-12"}>
            <div className="flex flex-wrap items-baseline gap-x-3">
              <h2 id={`group-${group.id}`} className="font-semibold">
                {group.name} <span className="font-normal text-muted tabular-nums">{items.length}</span>
              </h2>
              <p className="text-sm text-muted">{group.note}</p>
            </div>
            <ol
              className={
                main
                  ? "mt-3 divide-y divide-line rounded-lg border border-line bg-surface"
                  : group.id === "check"
                    ? "mt-2 divide-y divide-line border-y border-line"
                    : "mt-2"
              }
            >
              {items.map((approval) => (
                <li key={approval.id} id={approval.id} tabIndex={-1} className="scroll-mt-24">
                  <Row approval={approval} />
                </li>
              ))}
            </ol>
          </section>
        );
      })}
    </div>
  );
}
