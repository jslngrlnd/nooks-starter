"use client";

import { useCallback, useEffect, useState } from "react";
import type { EventsResponse } from "@/lib/events";

const POLL_MS = 5000;

type State = { data: EventsResponse | null; loadedAt: number; failed: boolean };

/** Loads events, then refreshes every 5 seconds while the tab is visible. */
export function useEvents() {
  const [state, setState] = useState<State>({ data: null, loadedAt: 0, failed: false });

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/events", {
        cache: "no-store",
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = (await response.json()) as EventsResponse;
      setState({ data, loadedAt: Date.now(), failed: false });
    } catch {
      // Keep showing the last good numbers.
      setState((previous) => ({ ...previous, failed: true }));
    }
  }, []);

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") void load();
    };
    const first = setTimeout(load, 0);
    const timer = setInterval(refresh, POLL_MS);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [load]);

  return { ...state, retry: load };
}
