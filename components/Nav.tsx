"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Relay" },
  { href: "/dashboard", label: "Dashboard" },
  { href: "/design", label: "Design" },
];

export function Nav() {
  const pathname = usePathname();
  return (
    <header className={`border-b bg-surface ${pathname === "/" ? "border-transparent" : "border-line"}`}>
      <nav
        aria-label="Main"
        className="flex h-14 items-center gap-1 px-5"
      >
        {LINKS.map(({ href, label }) => {
          const active = pathname === href;
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`rounded-md px-3 py-1.5 text-sm first:mr-auto first:-ml-3 ${
                active ? "font-medium text-ink" : "text-muted hover:text-ink"
              }`}
            >
              {label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
