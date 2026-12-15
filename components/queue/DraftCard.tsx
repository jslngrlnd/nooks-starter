"use client";

import { useEffect, useRef, useState } from "react";
import { CATEGORIES, type Draft } from "@/lib/data";
import { confidenceLevel, percent } from "./confidence";

export type Content = { subject: string; body: string };

export function DraftCard({
  draft,
  content,
  editing,
  onSave,
  onCancel,
}: {
  draft: Draft;
  content: Content;
  editing: boolean;
  onSave: (next: Content) => void;
  onCancel: () => void;
}) {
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

      {editing ? (
        <Editor content={content} onSave={onSave} onCancel={onCancel} />
      ) : (
        <div className="px-6 py-5">
          <h2 id="draft-subject" className="text-lg font-semibold">
            {content.subject}
          </h2>
          <p className="mt-3 whitespace-pre-line leading-relaxed">{content.body}</p>
        </div>
      )}
    </article>
  );
}

function Editor({
  content,
  onSave,
  onCancel,
}: {
  content: Content;
  onSave: (next: Content) => void;
  onCancel: () => void;
}) {
  const [subject, setSubject] = useState(content.subject);
  const [body, setBody] = useState(content.body);
  const bodyRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = bodyRef.current;
    if (!el) return;
    el.focus();
    el.setSelectionRange(0, 0);
    el.scrollTop = 0;
  }, []);

  function onKeyDown(event: React.KeyboardEvent) {
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      if (subject.trim() && body.trim()) onSave({ subject, body });
    } else if (event.key === "Escape") {
      event.preventDefault();
      onCancel();
    }
  }

  const empty = !subject.trim() || !body.trim();

  return (
    <form
      className="px-6 py-5"
      onKeyDown={onKeyDown}
      onSubmit={(event) => {
        event.preventDefault();
        if (!empty) onSave({ subject, body });
      }}
    >
      <h2 id="draft-subject" className="sr-only">
        Editing: {content.subject}
      </h2>
      <label className="block text-sm font-medium" htmlFor="edit-subject">
        Subject
      </label>
      <input
        id="edit-subject"
        value={subject}
        onChange={(e) => setSubject(e.target.value)}
        className="mt-1 w-full rounded-lg border border-line bg-page px-3 py-2 font-semibold"
      />
      <label className="mt-4 block text-sm font-medium" htmlFor="edit-body">
        Email
      </label>
      <textarea
        id="edit-body"
        ref={bodyRef}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        rows={Math.max(8, body.split("\n").length + 2)}
        className="mt-1 w-full rounded-lg border border-line bg-page px-3 py-2 leading-relaxed"
      />
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={empty}
          className="rounded-lg bg-ink px-5 py-2.5 text-sm font-medium text-page hover:opacity-85 disabled:opacity-40"
        >
          Save and send <span className="ml-1.5 text-xs opacity-60">⌘↵</span>
        </button>
        <button type="button" onClick={onCancel} className="px-3 py-1.5 text-sm text-muted hover:text-ink">
          Cancel <span className="ml-1.5 text-xs opacity-60">Esc</span>
        </button>
        {empty && <p className="text-sm text-danger">Subject and email can’t be empty.</p>}
      </div>
    </form>
  );
}
