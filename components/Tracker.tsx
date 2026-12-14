"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { track } from "@/lib/track";

/** Our own pages. Counting them would lower the product's funnel numbers. */
const UNTRACKED = ["/dashboard", "/design"];

// Module scope, so React's double-run of effects in dev doesn't count twice.
let lastPath: string | null = null;

/** Sends page_view on first load and on every route change, except on UNTRACKED pages. */
export function Tracker() {
  const pathname = usePathname();
  useEffect(() => {
    if (pathname === lastPath) return;
    lastPath = pathname;
    if (UNTRACKED.includes(pathname)) return;
    void track("page_view", { path: pathname });
  }, [pathname]);
  return null;
}
