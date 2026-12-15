import { CATEGORIES, type Draft } from "@/lib/data";
import { confidenceLevel, percent } from "./confidence";

export function DraftCard({ draft }: { draft: Draft }) {
  const level = confidenceLevel(draft.confidence);
  const { prospect, evidence } = draft;

  return (
    <article aria-labelledby="draft-subject" className="rounded-xl border border-line bg-surface">
      <header className="border-b border-line px-6 py-4">
        <p className="text-sm text-muted">To</p>
        <p className="font-medium">
          {prospect.name}
          <span className="font-normal text-muted">
            {" "}
            · {prospect.title}, {prospect.company}
          </span>
        </p>
      </header>

      <section aria-label="Why the agent wrote this" className="border-b border-line bg-page/60 px-6 py-4">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <span className="font-medium">{CATEGORIES[draft.category].label}</span>
          <span aria-hidden className="text-axis">
            ·
          </span>
          <span className={level === "Low" ? "font-medium text-danger" : "text-muted"}>
            {level} confidence ({percent(draft.confidence)})
          </span>
        </div>
        <p className="mt-2">{evidence.summary}</p>
        <p className="mt-1 text-sm text-muted">
          Source: {evidence.source} · seen {evidence.seen}
        </p>
        {draft.agentNote && (
          <p className="mt-3 rounded-lg bg-notice px-3 py-2 text-sm text-notice-ink">
            <span className="font-medium">Agent’s note:</span> {draft.agentNote}
          </p>
        )}
      </section>

      <div className="px-6 py-5">
        <h2 id="draft-subject" className="text-lg font-semibold">
          {draft.subject}
        </h2>
        <p className="mt-3 whitespace-pre-line leading-relaxed">{draft.body}</p>
      </div>
    </article>
  );
}
