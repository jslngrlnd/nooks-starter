/**
 * Relay's side of the welcome conversation. It puts one prepared approval in front of
 * Maya at a time, asks one question, and works out what her reply means.
 */
import { answer, dayOf, suggestNext, waitSuggestion } from "./assistant";
import { NEXT_CALL, type Approval } from "./data";
import {
  describe,
  hasOpenGuess,
  queueReducer,
  viewOf,
  type ChatMessage,
  type QueueAction,
  type QueueState,
  type Suggestion,
} from "./queue";
import { formatWhen, missesDeadline } from "./time";

type Message = Omit<ChatMessage, "from">;

export type Turn = {
  message: Message;
  action?: QueueAction;
  /** The question Maya just answered, if she answered one. */
  answered?: { suggestion: Suggestion; accepted: boolean };
};

/** How Relay introduces each item, and what it asks when it guessed something. */
type Brief = { say: string; ask?: { text: string; yes: string; no: string; request: string } };

export const BRIEFS: Record<string, Brief> = {
  "northwind-agenda": {
    say: "Your 3:40 with Sam has no agenda yet, so I wrote one.",
    ask: {
      text: "Lena hasn’t accepted the invite. Should I leave Lena out?",
      yes: "Yes, leave Lena out",
      no: "No, keep Lena in",
      request: "Leave Lena out",
    },
  },
  "halden-security": {
    say: "Priya needs three security answers before a 5:00 review, and they’re written.",
    ask: {
      text: "The newest report I found ends in December. Should I say the renewal is in progress?",
      yes: "Yes, say that",
      no: "No, March is right",
      request: "Say the renewal is in progress",
    },
  },
  "acme-pricing": {
    say: "You told Dana to expect a price today. I went with 12% off, the most you can offer without asking Theo.",
  },
  "corvid-forecast": {
    say: "Legal has the Corvid contract, so I’d move the deal into this quarter’s forecast.",
    ask: {
      text: "Elena didn’t give an exact close date. Should I leave the date alone?",
      yes: "Yes, leave the date",
      no: "No, use Dec 31",
      request: "Keep the close date as it is",
    },
  },
  "acme-deal-desk": { say: "Dana asked for closer to 15%. This asks Theo whether you have room." },
  "halden-review": { say: "Halden’s security review moved to today, so the CRM is out of date." },
  "quillon-intro": { say: "Ines offered to connect you with Henrik. I wrote a short introduction." },
  "brightloom-nudge": {
    say: "Marcus has been quiet for eight days. This nudge asks about Dialstack directly.",
  },
  "corvid-legal": { say: "You and Elena agreed on Thursday at 10:00 with legal. This confirms it." },
  "quillon-champion": { say: "Ines is opening doors for you at Quillon. I’d record that in the CRM." },
  "fernway-recap": {
    say: "Here’s a recap of today’s call for Amara.",
    ask: {
      text: "Amara only said spring, and I wrote March. Should I change it to spring?",
      yes: "Yes, say spring",
      no: "No, keep March",
      request: "Say spring, not March",
    },
  },
  "tessel-demo": { say: "Jonah wants a demo with real call data. This asks Leo to build it by Friday." },
  "acme-next-step": { say: "Your call with Dana is done, so Acme needs a new next step." },
  "halden-summary": { say: "The Halden team hasn’t heard that the review moved. This tells them." },
  "corvid-channel": { say: "This gives the Corvid team the time of Thursday’s legal call." },
  "northwind-company": { say: "Northwind’s record is missing two company details. I found both." },
  "brightloom-title": { say: "Marcus has a new job title, going by the latest email signature." },
  "fernway-notes": { say: "Here are today’s Fernway call notes for the team." },
  "tessel-recording": { say: "Jonah asked for the recording of this morning’s call." },
  "tessel-date": { say: "Jonah agreed to a demo on Friday, so I’d set that as the next step." },
};

const QUESTION = { email: "Should I send it?", slack: "Should I post it?", crm: "Should I update it?" };
const YES_LABEL = { email: "Send it", slack: "Post it", crm: "Update it" };

const join = (...parts: (string | undefined)[]) => parts.filter(Boolean).join(" ");

/** Asks whether the approval can go out. A "yes" to this approves it. */
const askToApprove = (item: Approval, text = ""): Message => ({
  text,
  ask: QUESTION[item.kind],
  itemId: item.id,
  ready: true,
});

/** Asks about a guess first, if Maya hasn't settled it. Otherwise asks to approve. */
function askAbout(state: QueueState, item: Approval, text = ""): Message {
  const ask = BRIEFS[item.id]?.ask;
  const key = `fix-${item.id}`;
  const settled = state.chat.some((m) => m.suggestion?.key === key && m.suggestion.answer === "dismissed");
  if (!ask || settled || !hasOpenGuess(state, item)) return askToApprove(item, text);
  return {
    text,
    ask: ask.text,
    itemId: item.id,
    suggestion: {
      key,
      accept: ask.yes,
      decline: ask.no,
      offer: { type: "say", text: ask.request, itemId: item.id },
    },
  };
}

export const introduce = (state: QueueState, item: Approval, lead?: string) =>
  askAbout(state, item, join(lead, BRIEFS[item.id]?.say ?? item.whyNow));

/** Moves on to whatever needs Maya next. */
function advance(state: QueueState, lead?: string, keepTheRest = false): Message {
  const { now, today, wait } = dayOf(state);
  const next = now[0] ?? today[0];
  if (next) return introduce(state, next, lead);
  if (wait.length === 0) {
    return { text: join(lead, `That’s everything. Good luck with ${NEXT_CALL.company} at ${NEXT_CALL.time}.`) };
  }
  const declined = state.chat.some(
    (m) => m.suggestion?.key.startsWith("wait-") && m.suggestion.answer === "dismissed",
  );
  if (keepTheRest || declined) return introduce(state, wait[0], lead);
  return {
    text: join(
      lead,
      `That’s everything due today. ${wait.length === 1 ? "One more" : `The other ${wait.length}`} can wait.`,
    ),
    ask: `Should I snooze ${wait.length === 1 ? "it" : "them"} until tomorrow?`,
    suggestion: waitSuggestion(wait),
  };
}

/* ---------- What a reply means ---------- */

const plain = (text: string) =>
  text.toLowerCase().replace(/’/g, "'").replace(/[^\w\s%':]/g, " ").replace(/\s+/g, " ").trim();

const AGREE = "yes|yeah|yep|yup|sure|ok|okay|please|do it|do that|go ahead|go for it|sounds good|looks good|that's (?:fine|right|good|great)|perfect|great|correct|thanks|thank you";
const YES = new RegExp(`^(?:${AGREE})(?: (?:${AGREE}))*$`);
const NO = /^(?:no|nope|nah|not yet|not now|don't|no thanks|no thank you)(?: (?:thanks|don't|not yet|leave it|keep it))*$/;
const NEXT = /^(?:ok |okay )?(?:next|skip|move on|come back to (?:it|this))(?: (?:one|it|this|this one|please))*$/;
const START = /walk me through|^(?:let's )?(?:start|begin|go|get started)\b|needs? me first|what's first/;
const WAITS = /what (?:can|could) wait|what's left for (?:later|tomorrow)/;
const REST = /\b(?:rest|those|them|others?|all)\b|\d/;

export function respond(
  text: string,
  { state, item, asked }: { state: QueueState; item: Approval | null; asked: Suggestion | null },
): Turn {
  const words = plain(text);
  const yes = YES.test(words);
  const no = NO.test(words);

  if (asked) {
    const { offer } = asked;
    const restOfThem =
      offer.type === "decide" && offer.decision === "snoozed" && /\b(?:snooze|hold|postpone)\b/.test(words) && REST.test(words) && !/\b(?:until|for) (?!tomorrow)/.test(words);
    if (yes || restOfThem || words === plain(asked.accept)) return accept(state, asked);
    if (no || words === plain(asked.decline)) return decline(state, asked);
  }
  const { now, today, wait } = dayOf(state);
  // "The rest" means what can wait, never the things due today.
  if (wait.length > 0 && /\b(?:snooze|hold|postpone)\b.*\b(?:the rest|the others|everything else)\b/.test(words)) {
    return { ...accept(state, waitSuggestion(wait)), answered: undefined };
  }
  if (START.test(words) || (!item && (yes || NEXT.test(words)))) {
    return { message: advance(state, undefined, true) };
  }
  if (WAITS.test(words)) {
    return wait.length === 0
      ? { message: advance(state, "Nothing is waiting for tomorrow.") }
      : {
          message: {
            text: `${wait.length === 1 ? "This one" : `These ${wait.length}`} can wait until tomorrow. Nobody is expecting ${wait.length === 1 ? "it" : "them"} today.`,
            ask: `Should I snooze ${wait.length === 1 ? "it" : "them"}?`,
            lists: [{ ids: wait.map((a) => a.id) }],
            suggestion: waitSuggestion(wait),
          },
        };
  }
  if (item && NEXT.test(words)) {
    const open = [...now, ...today, ...wait];
    const next = open[(open.findIndex((a) => a.id === item.id) + 1) % open.length];
    return next.id === item.id
      ? { message: askToApprove(item, "This is the last one.") }
      : { message: introduce(state, next, "I’ll leave that one open.") };
  }
  if (item && yes) {
    // "Yes" only sends when the last thing Relay asked was whether to send.
    const last = state.chat.findLast((m) => m.from === "relay");
    if (!last?.ready) return { message: askToApprove(item, "Just to be sure.") };
    return follow(state, item, answer("approve it", { state, item }));
  }
  if (item && no) {
    return {
      message: { text: "OK, it stays here. What should I change? I can also snooze it.", itemId: item.id },
    };
  }
  if (item && /^(?:why|explain|how do you know)\b/.test(words)) {
    const guess = item.flag && hasOpenGuess(state, item) ? item.flag.detail.replace(/\bRelay\b/g, "I") : "";
    return { message: { text: join(item.whyNow, guess || `${item.whyHere}.`), itemId: item.id } };
  }
  return follow(state, item, answer(text, { state, item }));
}

/** Turns a chat reply into the next step of the conversation. */
function follow(
  state: QueueState,
  item: Approval | null,
  { message, action }: { message: Message; action?: QueueAction },
): Turn {
  // A plan is about the whole day, so it takes the place of the open item.
  if (!action) return { message: { ...message, itemId: message.suggestion ? undefined : item?.id } };
  const after = queueReducer(state, action);
  const now = (id?: string) => after.items.find((a) => a.id === id) ?? null;
  const stillOpen = item !== null && now(item.id) !== null && !after.outcomes[item.id];

  switch (action.type) {
    case "decide": {
      const lead = action.ids.length === 1 ? confirm(after, action.ids[0]) : message.text;
      const next = suggestNext(after, action);
      if (next) return { action, message: { ...next, text: join(lead, next.text) } };
      return {
        action,
        message: stillOpen ? askAbout(after, now(item.id)!, `${lead} Back to this one.`) : advance(after, lead),
      };
    }
    case "edit":
      return { action, message: askAbout(after, now(action.changes[0].id)!, message.text) };
    case "undo": {
      const { decidedIds } = state.last!;
      const lead = decidedIds.length > 1 ? `Undone. Those ${decidedIds.length} are back in review.` : "Undone.";
      const back = now(decidedIds.length === 1 ? decidedIds[0] : item?.id);
      return { action, message: back ? askAbout(after, back, lead) : advance(after, lead, true) };
    }
    case "add":
      return { action, message: askToApprove(action.approval, `I drafted a follow-up to ${action.approval.deal.contact.name.split(" ")[0]}.`) };
    case "select": {
      const found = now(action.id)!;
      if (message.lists) return { action, message };
      return { action, message: introduce(after, found) };
    }
    case "addRule":
      if (message.suggestion || !stillOpen) return { action, message };
      return { action, message: askAbout(after, item, message.text) };
    default:
      return { action, message: { ...message, itemId: item?.id } };
  }
}

/** "Sent.", or "Snoozed until tomorrow at 8:30 am. That’s after it’s due." */
function confirm(after: QueueState, id: string) {
  const item = after.items.find((a) => a.id === id)!;
  const outcome = after.outcomes[id]!;
  const late = outcome.when && missesDeadline(outcome.when, item.dueInHours);
  return `${describe(item, outcome)}.${late ? " That’s after it’s due." : ""}`;
}

function accept(state: QueueState, suggestion: Suggestion): Turn {
  const { offer } = suggestion;
  const answered = { suggestion, accepted: true };
  if (offer.type === "say") {
    const item = state.items.find((a) => a.id === offer.itemId)!;
    return { ...follow(state, item, answer(offer.text, { state, item })), answered };
  }
  if (offer.type === "rule") {
    const action: QueueAction = { type: "addRule", text: offer.text };
    return { action, answered, message: advance(queueReducer(state, action), "Got it, I’ll ask first from now on.") };
  }
  if (offer.type === "add") {
    const action: QueueAction = { type: "add", approval: offer.approval, when: offer.when };
    return {
      action,
      answered,
      message: advance(queueReducer(state, action), `You’ll have it to approve ${formatWhen(offer.when)}.`),
    };
  }
  const ids = offer.ids.filter((id) => !state.outcomes[id]);
  const action: QueueAction = { type: "decide", ids, decision: offer.decision, when: offer.when };
  const after = queueReducer(state, action);
  const lead =
    ids.length === 1
      ? confirm(after, ids[0])
      : offer.decision === "snoozed"
        ? `Done. I’ll bring those ${ids.length} back ${formatWhen(offer.when!)}.`
        : `Done. All ${ids.length} are approved.`;
  return { action, answered, message: advance(after, lead) };
}

function decline(state: QueueState, suggestion: Suggestion): Turn {
  const { offer } = suggestion;
  const answered = { suggestion, accepted: false };
  if (offer.type === "say") {
    const item = state.items.find((a) => a.id === offer.itemId)!;
    return { answered, message: askToApprove(item, "OK, I’ll leave it as it is.") };
  }
  return { answered, message: advance(state, "No problem.", suggestion.key.startsWith("wait-")) };
}

/* ---------- What to show around the conversation ---------- */

/** The approval in front of Maya, unless it has been decided somewhere else. */
export function onTheTable(state: QueueState): Approval | null {
  const id = state.chat.findLast((m) => m.from === "relay")?.itemId;
  const item = state.items.find((a) => a.id === id);
  return item && viewOf(state.outcomes[item.id]) !== "done" ? item : null;
}

/** The two replies shown as buttons. Both can also be said. */
export function replies(message: ChatMessage, item: Approval | null): [string, string] | null {
  if (message.suggestion && !message.suggestion.answer) {
    return [message.suggestion.accept, message.suggestion.decline];
  }
  if (!item) return null;
  return [YES_LABEL[item.kind], item.dueInHours < 0.5 ? "Reject it" : "Snooze it until tomorrow"];
}

/** What's on Maya's plate, in one line for each deadline. */
export function plate(state: QueueState) {
  const { now, today, wait } = dayOf(state);
  return [
    { id: "now", label: "before your next call", items: now },
    { id: "today", label: "by the end of today", items: today },
    { id: "wait", label: "can wait until tomorrow", items: wait },
  ].filter((row) => row.items.length > 0);
}
