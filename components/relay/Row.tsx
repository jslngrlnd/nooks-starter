import { formatValue, type Approval, type Field, type Kind } from "@/lib/data";

const KIND: Record<Kind, string> = { email: "Email", slack: "Slack", crm: "CRM" };

/** Rows get smaller as risk drops, so the page's shape shows where to spend attention. */
export function Row({ approval }: { approval: Approval }) {
  if (approval.group === "judgment") return <JudgmentRow approval={approval} />;
  if (approval.group === "check") return <CheckRow approval={approval} />;
  return <RoutineRow approval={approval} />;
}

function JudgmentRow({ approval }: { approval: Approval }) {
  const { deal, flag } = approval;
  return (
    <article className="px-5 py-6 sm:px-7">
      <div className="flex items-baseline justify-between gap-6">
        <h3 className="text-xl leading-snug font-semibold tracking-[-0.012em] text-balance">
          {approval.title}
        </h3>
        <p className="shrink-0 text-sm font-medium">{approval.due}</p>
      </div>
      <p className="mt-1 text-sm text-muted">
        <Details approval={approval} />, {deal.stage.toLowerCase()}
      </p>

      <div className="mt-4 max-w-[38rem]">
        <Preview approval={approval} />
      </div>

      <div className="mt-4 max-w-[38rem] space-y-1 text-sm">
        {flag && <p className="font-medium">{flag.label}</p>}
        <p className="text-pretty text-muted">
          {approval.whyHere}. {approval.whyNow}
        </p>
      </div>
    </article>
  );
}

function CheckRow({ approval }: { approval: Approval }) {
  return (
    <article className="py-3.5">
      <div className="flex items-baseline justify-between gap-6">
        <h3 className="font-medium">{approval.title}</h3>
        <p className="shrink-0 text-sm text-muted">{approval.due}</p>
      </div>
      <p className="mt-0.5 text-sm text-muted">
        <Details approval={approval} />. {approval.whyHere}.
        {approval.flag && (
          <>
            {" "}
            <mark className="rounded-[2px] bg-mark px-1 py-px text-mark-ink">{approval.flag.label}</mark>
          </>
        )}
      </p>
    </article>
  );
}

function RoutineRow({ approval }: { approval: Approval }) {
  return (
    <article className="flex items-baseline gap-4 py-1.5 text-sm">
      <p className="w-10 shrink-0 text-muted">{KIND[approval.kind]}</p>
      <h3 className="min-w-0 flex-1">{approval.title}</h3>
      <p className="hidden shrink-0 text-muted sm:block">{approval.whyHere}</p>
    </article>
  );
}

function Details({ approval }: { approval: Approval }) {
  const { deal, kind } = approval;
  return (
    <>
      {kind === "crm" ? "CRM update" : KIND[kind]} for {deal.company},{" "}
      <span className="tabular-nums">{formatValue(deal.value)}</span>
    </>
  );
}

/** The words or values that would leave Relay, with anything it guessed highlighted. */
function Preview({ approval }: { approval: Approval }) {
  const quote = approval.flag?.quote;
  if (approval.kind === "crm") return <FieldChanges fields={approval.fields} quote={quote} />;
  return (
    <blockquote className="border-l-2 border-accent pl-4 text-[1.0625rem] leading-relaxed text-pretty">
      <Highlight text={approval.kind === "email" ? approval.excerpt : approval.message} quote={quote} />
    </blockquote>
  );
}

function FieldChanges({ fields, quote }: { fields: Field[]; quote?: string }) {
  return (
    <dl className="space-y-1 border-l-2 border-accent pl-4">
      {fields.map((field) => (
        <div key={field.name} className="flex flex-wrap gap-x-3">
          <dt className="w-24 text-muted">{field.name}</dt>
          <dd>
            <del className="text-muted">
              <span className="sr-only">from </span>
              {field.from}
            </del>{" "}
            <ins className="ml-1.5 font-medium no-underline">
              <span className="sr-only">to </span>
              <Highlight text={field.to} quote={quote} />
            </ins>
          </dd>
        </div>
      ))}
    </dl>
  );
}

function Highlight({ text, quote }: { text: string; quote?: string }) {
  const at = quote ? text.indexOf(quote) : -1;
  if (!quote || at < 0) return text;
  return (
    <>
      {text.slice(0, at)}
      <mark className="rounded-[2px] bg-mark box-decoration-clone px-0.5 py-px text-mark-ink">{quote}</mark>
      {text.slice(at + quote.length)}
    </>
  );
}
