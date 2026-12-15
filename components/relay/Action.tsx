export function Action({
  children,
  shortcut,
  primary,
  ...props
}: {
  shortcut?: string;
  primary?: boolean;
} & React.ComponentProps<"button">) {
  return (
    <button
      type="button"
      aria-keyshortcuts={shortcut}
      className={`flex h-9 shrink-0 items-center gap-2 rounded-md px-3 text-sm font-medium disabled:opacity-45 ${
        primary
          ? "bg-accent text-surface enabled:hover:opacity-90"
          : "border border-line text-ink enabled:hover:bg-page aria-expanded:bg-page"
      }`}
      {...props}
    >
      {children}
      {shortcut && (
        <kbd aria-hidden className="font-sans text-xs font-normal opacity-70 pointer-coarse:hidden">
          {shortcut}
        </kbd>
      )}
    </button>
  );
}
