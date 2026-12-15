/** Centered column for reading pages. The approvals inbox uses the full window. */
export default function PagesLayout({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto w-full max-w-6xl px-5 py-8 sm:px-8">{children}</div>;
}
