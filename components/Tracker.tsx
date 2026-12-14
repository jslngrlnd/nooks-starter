"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { track } from "@/lib/track";

// Module scope, so React's double-run of effects in dev doesn't count twice.
let lastPath: string | null = null;

/** Sends page_view on first load and on every route change. */
export function Tracker() {
  const pathname = usePathname();
  useEffect(() => {
    if (pathname === lastPath) return;
    lastPath = pathname;
    void track("page_view", { path: pathname });
  }, [pathname]);
  return null;
}
