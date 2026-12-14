"use client";

import Link from "next/link";
import { useState } from "react";
import { track } from "@/lib/track";

type Status = "idle" | "sending" | "sent" | "failed";

/** Placeholder for the product's first key action. */
export function IntentButton() {
  const [status, setStatus] = useState<Status>("idle");

  async function handleClick() {
    if (status === "sending") return;
    setStatus("sending");
    const saved = await track("cta_clicked", { intent: true, location: "home" });
    setStatus(saved ? "sent" : "failed");
  }

  return (
    <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-3">
      <button
        type="button"
        onClick={handleClick}
        // aria-disabled rather than disabled, so keyboard focus isn't lost mid-click
        aria-disabled={status === "sending"}
        className="rounded-lg bg-ink px-5 py-2.5 text-sm font-medium text-page hover:opacity-85 active:opacity-75"
      >
        Send a test event
      </button>
      <p role="status" className="text-sm text-muted">
        {status === "sending" && "Sending…"}
        {status === "sent" && (
          <>
            Event saved.{" "}
            <Link href="/dashboard" className="text-ink underline underline-offset-4">
              See it on the dashboard
            </Link>
          </>
        )}
        {status === "failed" && (
          <span className="text-danger">The event wasn’t saved. Try again.</span>
        )}
      </p>
    </div>
  );
}
