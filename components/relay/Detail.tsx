import { missesDeadline } from "@/lib/time";
import { canReopen, describe, type Outcome } from "@/lib/queue";
import {
  formatValue,
  type Approval,
  type CrmApproval,
  type EmailApproval,
  type Message,
  type SlackApproval,
} from "@/lib/data";

/** Everything Maya needs to decide on one approval. */
export function Detail({
  approval,
  outcome,
  guess,
  edit,
  requests,
  skipped,
  onRequest,
  onReopen,
  onToggleField,
}: {
  approval: Approval;
  outcome?: Outcome;
  /** The draft still contains something Relay guessed. */
  guess: boolean;
  /** The words changed in chat. Empty when the whole draft changed, undefined when nothing did. */
  edit?: string;
  /** Changes Maya can ask for in one click. */
  requests: string[];
  onRequest: (text: string) => void;
  onReopen: () => void;
  skipped: readonly string[];
  onToggleField: (field: string) => void;
}) {
  const { deal, flag } = approval;
  return (
    <article aria-labelledby="detail-title" className="max-w-[42rem] px-6 pt-5 pb-10 sm:px-8">
      {outcome && (
        <p className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 rounded-md bg-page px-3.5 py-2.5 text-sm">
          <span>
            <span className="font-medium">{describe(approval, outcome)}</span>
            {outcome.when && missesDeadline(outcome.when, approval.dueInHours) && (
              <span className="ml-3 text-danger">This was due {lowerFirst(approval.due)}</span>
            )}
          </span>
          {canReopen(approval, outcome) && (
            <button
              type="button"
              onClick={onReopen}
              className="font-medium text-accent hover:underline hover:underline-offset-4"
            >
              Move back to review
            </button>
          )}
        </p>
      )}
      <h2 id="detail-title" className="text-xl leading-snug font-semibold tracking-[-0.012em]">
        {approval.title}
      </h2>
      <p className="mt-1 text-sm text-muted">
        {deal.contact.name}, {deal.contact.title} at {deal.company}. {formatValue(deal.value)} a year,{" "}
        {deal.stage.toLowerCase()}.
      </p>
      <p className="mt-4 text-pretty">
        {approval.whyNow} <span className="text-muted">{approval.whyHere}.</span>
      </p>

      {flag && guess && (
        <p className="mt-4 text-pretty">
          <mark className="rounded-[2px] bg-mark px-1 py-px font-medium text-mark-ink">{flag.label}.</mark>{" "}
          {flag.detail}
        </p>
      )}

      {requests.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2 text-sm">
          {requests.map((request) => (
            <button
              key={request}
              type="button"
              onClick={() => onRequest(request)}
              className="min-h-8 rounded-md border border-accent px-2.5 font-medium text-accent hover:bg-accent-soft"
            >
              {request}
            </button>
          ))}
        </div>
      )}

      <div className="mt-5 border-t border-line pt-5">
        {approval.kind === "crm" ? (
          <Fields
            approval={approval}
            locked={outcome?.decision === "approved" || outcome?.decision === "rejected"}
            edit={edit}
            skipped={skipped}
            onToggle={onToggleField}
          />
        ) : (
          <>
            <Draft approval={approval} edit={edit} />
            {edit === "" && <p className="mt-4 text-sm text-muted">Rewritten in chat</p>}
          </>
        )}
      </div>

      {approval.kind !== "crm" && approval.thread.length > 0 && <Thread messages={approval.thread} />}
    </article>
  );
}

/** The message as it would go out. */
export function Draft({ approval, edit }: { approval: EmailApproval | SlackApproval; edit?: string }) {
  return (
    <>
      <dl className="space-y-1 text-sm">
        {approval.kind === "email" ? (
          <>
            <Line label="To">{approval.to}</Line>
            <Line label="Subject">{approval.subject}</Line>
          </>
        ) : (
          <Line label="Post to">{approval.channel}</Line>
        )}
      </dl>
      <div className="mt-4 leading-relaxed whitespace-pre-wrap">
        <Marked
          text={approval.kind === "email" ? approval.body : approval.message}
          guess={approval.flag?.quote}
          edit={edit}
        />
      </div>
    </>
  );
}

const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

function Line({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <dt className="w-14 shrink-0 text-muted">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  );
}

export function Fields({
  approval,
  locked,
  edit,
  skipped,
  onToggle,
}: {
  approval: CrmApproval;
  locked: boolean;
  edit?: string;
  skipped: readonly string[];
  onToggle: (field: string) => void;
}) {
  return (
    <fieldset disabled={locked}>
      <legend className="text-sm text-muted">Changes to {approval.record}</legend>
      <div className="mt-2 divide-y divide-line">
        {approval.fields.map((field) => {
          const on = !skipped.includes(field.name);
          return (
            <label key={field.name} className="flex items-baseline gap-3 py-2.5">
              <input
                type="checkbox"
                checked={on}
                onChange={() => onToggle(field.name)}
                className="size-4 shrink-0 translate-y-0.5 accent-accent"
              />
              <span className="w-32 shrink-0 text-muted">{field.name}</span>
              <span className="flex min-w-0 flex-wrap gap-x-3">
                <del className={on ? "text-muted" : "no-underline"}>
                  <span className="sr-only">from </span>
                  {field.from}
                </del>
                {on && (
                  <ins className="font-medium no-underline">
                    <span className="sr-only">to </span>
                    <Marked text={field.to} guess={approval.flag?.quote} edit={edit} />
                  </ins>
                )}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

export function Thread({ messages }: { messages: Message[] }) {
  return (
    <section className="mt-8 border-t border-line pt-5">
      <h3 className="text-sm text-muted">Earlier messages</h3>
      <ol className="mt-3 space-y-4 text-sm">
        {messages.map((message) => (
          <li key={message.when}>
            <p>
              <span className="font-medium">{message.from}</span>{" "}
              <span className="ml-1 text-muted">{message.when}</span>
            </p>
            <p className="mt-0.5 text-pretty">{message.text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Highlighter for words Relay guessed, pen for words Maya changed in chat. */
function Marked({ text, guess, edit }: { text: string; guess?: string; edit?: string }) {
  const editAt = edit ? text.indexOf(edit) : -1;
  if (edit && editAt >= 0) {
    return (
      <>
        <Marked text={text.slice(0, editAt)} guess={guess} />
        <span className="underline decoration-accent decoration-2 underline-offset-4">{edit}</span>
        <Marked text={text.slice(editAt + edit.length)} guess={guess} />
      </>
    );
  }
  const at = guess ? text.indexOf(guess) : -1;
  if (!guess || at < 0) return text;
  return (
    <>
      {text.slice(0, at)}
      <mark className="rounded-[2px] bg-mark box-decoration-clone px-0.5 py-px text-mark-ink">{guess}</mark>
      {text.slice(at + guess.length)}
    </>
  );
}
