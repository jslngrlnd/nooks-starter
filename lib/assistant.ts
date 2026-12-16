/**
 * The scripted assistant. It reads a message, then returns a reply and at most one
 * change to the queue. The app makes the change, so chat can only do what buttons can.
 */
import { DEALS, NEXT_CALL, type Approval, type Deal } from "./data";
import {
  draftOf,
  hasOpenGuess,
  viewOf,
  type Change,
  type ChatMessage,
  type Decision,
  type QueueAction,
  type QueueState,
  type Suggestion,
} from "./queue";
import { formatWhen, parseWhen } from "./time";

export type Reply = {
  message: Omit<ChatMessage, "from">;
  action?: QueueAction;
};

type Context = { state: QueueState; item: Approval | null };

const MAX_DISCOUNT = 12;
const PRICE = /(\d+)% off, which brings the annual cost to \$[\d,]+/;

const firstName = (deal: Deal) => deal.contact.name.split(" ")[0];
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const isOpen = (state: QueueState, a: Approval) => viewOf(state.outcomes[a.id]) !== "done";
const inReview = (state: QueueState) => state.items.filter((a) => !state.outcomes[a.id]);

/* ---------- Suggested changes, shown beside the draft ---------- */

type Fix = {
  label: string;
  /** Other ways Maya might ask for the same thing. */
  says: RegExp;
  reply: string;
  swap?: [from: string, to: string];
  skip?: string[];
};

const FIXES: Record<string, Fix[]> = {
  "halden-security": [
    {
      label: "Say the renewal is in progress",
      says: /renewal|in progress|december|not sure about (the )?date/,
      reply: "Done. The draft now only claims what I can prove from the report in your drive.",
      swap: [
        "Our SOC 2 Type II report is current through March, and I’ve attached it here.",
        "Our SOC 2 Type II report runs through December, and I’ve attached it here. The renewal is in progress.",
      ],
    },
  ],
  "corvid-forecast": [
    {
      label: "Keep the close date as it is",
      says: /(keep|leave|don.t change).*(date|jan)/,
      reply: "Done. The close date stays at Jan 29. Forecast and amount will still update.",
      skip: ["Close date"],
    },
  ],
  "quillon-intro": [
    {
      label: "Offer exact times",
      says: /(exact|specific) time|offer.*time/,
      reply: "Done. Both times are free on your calendar.",
      swap: [
        "Do you have 20 minutes on Thursday or Friday?",
        "Could you do 20 minutes on Thursday at 2:00 or Friday at 10:00?",
      ],
    },
  ],
  "brightloom-nudge": [
    {
      label: "Don’t name Dialstack",
      says: /dialstack|competitor/,
      reply: "Done. It now asks about “another option” and doesn’t name them.",
      swap: [
        "You mentioned the team was looking at Dialstack alongside us. If Dialstack is ahead, I’d rather hear why now than guess.",
        "You mentioned the team was comparing us with another option. If they’re ahead, I’d rather hear why now than guess.",
      ],
    },
  ],
  "northwind-agenda": [
    {
      label: "Leave Lena out",
      says: /lena|leave (her|him|them) out/,
      reply: "Done. It now only mentions Sam.",
      swap: ["you and Lena", "you"],
    },
  ],
  "fernway-recap": [
    {
      label: "Say spring, not March",
      says: /spring|march/,
      reply: "Done. That matches what Amara said on the call.",
      swap: ["a March start", "a spring start"],
    },
  ],
};

const SHORTER: Record<string, string> = {
  "halden-security": `Hi Priya,

Three answers for your 5:00 review:

SOC 2 Type II: current through March, attached.
Encryption: recordings are encrypted at rest and in transit.
Retention: you choose, from 30 days up to two years.

Maya`,
  "quillon-intro": `Hi Henrik,

Ines Marchetti suggested I write. She said new reps take about seven months to hit quota, and that you want it under four.

Do you have 20 minutes on Thursday or Friday?

Maya`,
  "fernway-recap": `Hi Amara,

We’re working toward a March start with the Denver team first. By Friday I’ll send you a food distributor reference and a cost for 40 seats.

Did I miss anything?

Maya`,
};

const canFix = (state: QueueState, a: Approval, fix: Fix) =>
  fix.swap
    ? Boolean(draftOf(a)?.includes(fix.swap[0]))
    : !fix.skip?.every((name) => state.skippedFields[a.id]?.includes(name));

/** Short requests Maya can click instead of typing. */
export function quickRequests(state: QueueState, a: Approval): string[] {
  if (!isOpen(state, a)) return [];
  const labels = (FIXES[a.id] ?? []).filter((f) => canFix(state, a, f)).map((f) => f.label);
  if (a.id === "acme-pricing") {
    const percent = Number(draftOf(a)!.match(PRICE)?.[1]);
    if (percent > 10) labels.push("Offer 10% to start");
  }
  if (SHORTER[a.id] && !(a.id in state.edits)) labels.push("Make it shorter");
  return labels;
}

/* ---------- Planning the day ---------- */

/** What's left to review, by when it matters. */
export function dayOf(state: QueueState) {
  const open = inReview(state);
  return {
    now: open.filter((a) => a.dueInHours < 0.5),
    today: open
      .filter((a) => a.dueInHours >= 0.5 && a.dueInHours < 8)
      .sort((a, b) => a.dueInHours - b.dueInHours),
    wait: open.filter((a) => a.dueInHours >= 8),
  };
}

export function planDay(state: QueueState): Omit<ChatMessage, "from"> {
  const open = inReview(state);
  const { now, today, wait } = dayOf(state);

  if (open.length === 0) return { text: "Everything is decided. You’re clear until your next call." };
  if (now.length + today.length === 0) {
    return {
      text: `Nothing else is due today. ${plural(wait.length, "approval")} can wait until tomorrow.`,
      suggestion: waitSuggestion(wait),
    };
  }
  const lists = [
    { name: `Before your ${NEXT_CALL.time} call`, ids: now.map((a) => a.id) },
    { name: "By the end of today", ids: today.map((a) => a.id) },
  ].filter((l) => l.ids.length > 0);
  const opening =
    now.length > 0
      ? `You have 10 minutes before ${NEXT_CALL.company}. Here’s the order I’d go in.`
      : "The call prep is done. Here’s what’s left for today.";
  return {
    text: wait.length > 0 ? `${opening} The other ${wait.length} can wait until tomorrow.` : opening,
    lists,
    suggestion: wait.length > 0 ? waitSuggestion(wait) : undefined,
  };
}

export const waitSuggestion = (wait: readonly Approval[]): Suggestion => ({
  key: `wait-${wait.length}`,
  accept: wait.length === 1 ? "Snooze it until tomorrow" : `Snooze those ${wait.length} until tomorrow`,
  decline: "Keep them here",
  offer: { type: "decide", ids: wait.map((a) => a.id), decision: "snoozed", when: "2026-12-16T08:30" },
});

/* ---------- Suggestions based on what Maya just did ---------- */

export function suggestNext(
  after: QueueState,
  action: QueueAction,
): Omit<ChatMessage, "from"> | null {
  const made = (key: string) => after.chat.some((m) => m.suggestion?.key === key);

  // Predictive: she has corrected the same kind of mistake twice.
  const corrected = (state: QueueState) =>
    state.items.filter((a) => a.flag && !hasOpenGuess(state, a)).length;
  if (corrected(after) >= 2 && !made("stop-guessing")) {
    return {
      text: "You’ve now corrected two of my guesses.",
      ask: "Should I ask you first when I’m missing a date, a price or a name?",
      suggestion: {
        key: "stop-guessing",
        accept: "Yes, ask me first",
        decline: "No, keep guessing",
        offer: { type: "rule", text: "Ask before guessing a date, a price or a name." },
      },
    };
  }
  if (action.type !== "decide") return null;

  // Proactive: the next step on a deal that just moved.
  const sent = action.decision === "approved" || action.decision === "scheduled";
  const pricing = after.items.find((a) => a.id === "acme-pricing")!;
  if (sent && action.ids.includes(pricing.id) && !made("acme-nudge")) {
    return {
      text: "Dana usually replies within a day.",
      ask: "Should I have a nudge ready for Thursday, in case there’s no reply?",
      suggestion: {
        key: "acme-nudge",
        accept: "Yes, have it ready",
        decline: "No thanks",
        offer: {
          type: "add",
          when: "2026-12-17T09:00",
          approval: {
            ...followUp(pricing.deal, "acme-nudge"),
            title: "Nudge Dana about the pricing",
            whyNow: "Dana hasn’t replied to the revised pricing.",
          },
        },
      },
    };
  }
  if (action.ids.length !== 1) return null;
  const item = after.items.find((a) => a.id === action.ids[0])!;

  // Predictive: two routine items approved without changes.
  if (action.decision === "approved" && item.group === "routine" && !made("routine")) {
    const routine = after.items.filter((a) => a.group === "routine");
    const approved = routine.filter((a) => after.outcomes[a.id]?.decision === "approved" && !(a.id in after.edits));
    const left = routine.filter((a) => !after.outcomes[a.id]);
    if (approved.length >= 2 && left.length > 0) {
      return {
        text: `You approved ${approved.length} routine updates without changes. ${left.length === 1 ? "One more is" : `${left.length} more are`} like them.`,
        ask: `Should I approve ${left.length === 1 ? "it" : "them"} too?`,
        lists: [{ ids: left.map((a) => a.id) }],
        suggestion: {
          key: "routine",
          accept: left.length === 1 ? "Approve it" : "Approve the rest",
          decline: "I’ll check them",
          offer: { type: "decide", ids: left.map((a) => a.id), decision: "approved" },
        },
      };
    }
  }

  // Predictive: she's putting a whole deal off.
  if (action.decision === "snoozed") {
    const key = `snooze-${item.deal.id}`;
    const sameDeal = after.items.filter((a) => a.deal.id === item.deal.id);
    const snoozed = sameDeal.filter((a) => after.outcomes[a.id]?.decision === "snoozed");
    const left = sameDeal.filter((a) => !after.outcomes[a.id]);
    if (snoozed.length >= 2 && left.length > 0 && !made(key)) {
      return {
        text: `You’ve snoozed two ${item.deal.company} items.`,
        ask: `Should the rest wait until ${formatWhen(action.when!)} too?`,
        lists: [{ ids: left.map((a) => a.id) }],
        suggestion: {
          key,
          accept: "Snooze the rest",
          decline: "No, leave them",
          offer: { type: "decide", ids: left.map((a) => a.id), decision: "snoozed", when: action.when },
        },
      };
    }
  }
  return null;
}

/** What Relay says after Maya teaches it something. */
export function ruleSaved(state: QueueState, rule: string): Omit<ChatMessage, "from"> {
  const limit = Number(rule.match(/(\d+)\s?%/)?.[1]);
  const pricing = state.items.find((a) => a.id === "acme-pricing")!;
  const offered = Number(draftOf(pricing)!.match(PRICE)?.[1]);
  if (limit && offered > limit && isOpen(state, pricing)) {
    return {
      text: `Got it, I’ll remember that. Dana’s draft offers ${offered}%, which breaks this rule.`,
      ask: `Should I bring it down to ${limit}%?`,
      suggestion: {
        key: `limit-${limit}`,
        accept: `Change it to ${limit}%`,
        decline: "Leave this one",
        offer: { type: "say", text: `Make it ${limit}%`, itemId: pricing.id },
      },
    };
  }
  if (/guess/i.test(rule)) {
    const guesses = inReview(state).filter((a) => hasOpenGuess(state, a));
    if (guesses.length > 0) {
      return {
        text: `Got it, I’ll ask first from now on. ${guesses.length === 1 ? "This one still has" : "These still have"} a guess for you to check.`,
        lists: [{ ids: guesses.map((a) => a.id) }],
      };
    }
  }
  return { text: "Got it, I’ll remember that." };
}

/* ---------- Understanding a message ---------- */

function followUp(deal: Deal, id: string): Approval {
  const name = firstName(deal);
  const ask: Record<string, string> = {
    Negotiation: "Where did you land on the pricing? If something in it doesn’t work, tell me and we’ll sort it out.",
    Contract: "Is legal waiting on anything from us? I can get answers to them the same day.",
    "Security review": "How did the review go? If any questions are still open, I’ll get you answers today.",
    Proposal: "Have you had a chance to look at the proposal? I’m happy to walk the team through it.",
    Evaluation: "How is the team finding it so far? I’d like to fix anything that’s getting in the way.",
    Discovery: "Is this still a priority for the new year? If so, I have an idea for a first step.",
  };
  return {
    id,
    kind: "email",
    deal,
    group: "check",
    title: `Follow up with ${name} at ${deal.company}`,
    whyNow: "You asked for this in chat.",
    whyHere: "Goes to a buyer",
    dueInHours: 48,
    due: "This week",
    to: deal.contact.email,
    subject: "Checking in",
    excerpt: ask[deal.stage],
    body: `Hi ${name},\n\n${ask[deal.stage]}\n\nMaya`,
    thread: [],
  };
}

const findDeal = (lower: string) =>
  DEALS.find((d) =>
    [d.company.split(" ")[0], firstName(d)].some((n) => new RegExp(`\\b${n.toLowerCase()}`).test(lower)),
  );

/** Works out which approvals a message is about. */
function findTargets(lower: string, { state, item }: Context): Approval[] | "tick" {
  const checked = state.items.filter((a) => state.checked.includes(a.id) && isOpen(state, a));
  if (/\b(these|those|them|ticked|selected)\b/.test(lower)) return checked.length > 0 ? checked : "tick";
  if (/\broutine\b/.test(lower)) return inReview(state).filter((a) => a.group === "routine");
  const deal = findDeal(lower);
  if (deal) return inReview(state).filter((a) => a.deal.id === deal.id);
  if (/\b(all|everything|the rest)\b/.test(lower)) return inReview(state);
  if (checked.length > 0 && !/\b(this|it)\b/.test(lower)) return checked;
  return item && isOpen(state, item) ? [item] : [];
}

const say = (text: string, action?: QueueAction, lists?: ChatMessage["lists"]): Reply => ({
  message: { text, lists },
  action,
});

const FILLER = /^(?:(?:um+|uh+|so|ok|okay|hey|relay|yes|yeah|no|actually|please|just|can you|could you|let's)\b[\s,.]*)+/i;

export function answer(text: string, context: Context): Reply {
  const { state, item } = context;
  // Speech comes with false starts, such as "um, okay, can you send it".
  const raw = text.trim().replace(FILLER, "") || text.trim();
  const lower = raw.toLowerCase().replace(/’/g, "'");

  if (/^(always|never|from now on|remember|going forward)\b/.test(lower)) {
    const rule = raw.replace(/^(from now on|going forward|remember( that| to)?),?\s*/i, "");
    const sentence = rule.charAt(0).toUpperCase() + rule.slice(1).replace(/[.!]*$/, ".");
    return { message: ruleSaved(state, sentence), action: { type: "addRule", text: sentence } };
  }
  if (/^undo\b/.test(lower)) {
    return state.last
      ? say(`Undone. (${state.last.label})`, { type: "undo" })
      : say("There’s nothing to undo.");
  }
  if (/what did .+ (say|write|ask)|last (message|email)|show.*(thread|history)/.test(lower)) {
    const latest = item && item.kind !== "crm" ? item.thread.findLast((m) => m.from !== "Maya") : null;
    return latest
      ? say(`${latest.from.split(" ")[0]} wrote: “${latest.text}” That was ${latest.when.toLowerCase().replace(/^(mon|tues|wednes|thurs|fri|satur|sun)/, (d) => d.charAt(0).toUpperCase() + d.slice(1))}.`)
      : say("There are no earlier messages on this one.");
  }
  if (/^(skip|next|move on)\b/.test(lower)) return say("Moved on. It’s still in review.", { type: "move", by: 1 });
  if (/^(why|explain|how do you know|where did)\b/.test(lower)) {
    if (!item) return say("Open an approval and ask me again, so I know which one you mean.");
    const guess = item.flag && hasOpenGuess(state, item) ? ` ${item.flag.label}. ${item.flag.detail}` : "";
    return say(`${item.whyNow} ${item.whyHere}, so I put it under “${GROUP_NAMES[item.group]}”.${guess}`);
  }
  if (/\bplan\b|my day|what.*(first|next|now)|where.*start|priorit/.test(lower)) {
    return { message: planDay(state) };
  }

  const edited = item && isOpen(state, item) ? editItem(raw, lower, item, state) : null;
  if (edited) return edited;

  if (/(add|draft|write|create|prepare).*(follow.?up|nudge|email)/.test(lower)) {
    const deal = findDeal(lower) ?? item?.deal;
    if (!deal) return say("Which deal is it for? Try “add a follow-up for Acme”.");
    const approval = followUp(deal, `follow-up-${state.items.length}`);
    return say(
      `I drafted a follow-up to ${firstName(deal)} and opened it. It won’t go out until you approve it.`,
      { type: "add", approval },
    );
  }

  const decision: Decision | null = /\b(remove|reject|delete|drop)\b/.test(lower)
    ? "rejected"
    : /\b(snooze|later|postpone|push|hold)\b/.test(lower) && !/send .*later/.test(lower)
      ? "snoozed"
      : /\b(schedule|send|approve|post|update)\b/.test(lower)
        ? "approved"
        : null;
  if (decision) return decideTargets(lower, decision, context);

  if (/^(open|show|go to)\b/.test(lower)) {
    const found = findTargets(lower, context);
    if (found !== "tick" && found.length > 0) {
      return found.length === 1
        ? say("Here it is.", { type: "select", id: found[0].id })
        : say(`There are ${found.length}.`, { type: "select", id: found[0].id }, [{ ids: found.map((a) => a.id) }]);
    }
  }
  return say(
    item
      ? "I didn’t follow that. You can ask me to change this draft, explain it, snooze it or schedule it."
      : "I didn’t follow that. Try “plan my day”, “snooze Tessel until Monday” or “add a follow-up for Acme”.",
  );
}

const GROUP_NAMES = { judgment: "Needs your judgment", check: "Quick check", routine: "Routine" };

function decideTargets(lower: string, decision: Decision, context: Context): Reply {
  const { state } = context;
  const targets = findTargets(lower, context);
  if (targets === "tick") return say("Tick the ones you mean in the list, then ask me again.");
  if (targets.length === 0) return say("I couldn’t find an open approval for that.");

  const ids = targets.map((a) => a.id);
  const what = targets.length === 1 ? `“${targets[0].title}”` : plural(targets.length, "item");
  const lists = targets.length > 1 ? [{ ids }] : undefined;

  if (decision === "rejected") {
    return say(`Removed ${what}. They’re under Done if you change your mind.`.replace("They’re", targets.length === 1 ? "It’s" : "They’re"), { type: "decide", ids, decision }, lists);
  }
  if (decision === "snoozed") {
    const when = parseWhen(lower, "08:30") ?? "2026-12-16T08:30";
    return say(`Snoozed ${what} until ${formatWhen(when)}.`, { type: "decide", ids, decision, when }, lists);
  }

  // Sending. Several at once is only for routine items.
  if (targets.length > 1 && targets.some((a) => a.group !== "routine")) {
    return say("I only approve routine items together. These need you to look at them one at a time.", { type: "select", id: ids[0] }, lists);
  }
  const when = parseWhen(lower, "08:00");
  if (when || /\bschedule\b|later/.test(lower)) {
    if (targets.some((a) => a.kind === "crm")) {
      return say("CRM updates can’t be scheduled, because nothing gets sent. I can snooze it for you.");
    }
    if (!when) return say("What time? Try “send it tomorrow at 8”.");
    return say(`Scheduled ${what} for ${formatWhen(when)}.`, { type: "decide", ids, decision: "scheduled", when }, lists);
  }
  if (targets.some((a) => a.kind === "crm" && (state.skippedFields[a.id]?.length ?? 0) >= a.fields.length)) {
    return say("Every field is unticked, so there’s nothing to update.");
  }
  return say(`Approved ${what}.`, { type: "decide", ids, decision: "approved" }, lists);
}

/** Changes the open draft. Null when the message isn't asking for an edit. */
function editItem(raw: string, lower: string, item: Approval, state: QueueState): Reply | null {
  const edit = (reply: string, ...changes: Change[]) => say(reply, { type: "edit", changes });

  const fix = (FIXES[item.id] ?? []).find(
    (f) => canFix(state, item, f) && (f.label.toLowerCase().replace(/’/g, "'") === lower || f.says.test(lower)),
  );
  if (fix?.swap) {
    const [from, to] = fix.swap;
    return edit(fix.reply, { id: item.id, text: draftOf(item)!.replace(from, () => to), mark: to });
  }
  if (fix?.skip) {
    const skip = [...new Set([...(state.skippedFields[item.id] ?? []), ...fix.skip])];
    return edit(fix.reply, { id: item.id, skip });
  }

  if (item.kind === "crm") {
    const match = raw.match(/^(?:change|set|make|update)\s+(?:the\s+)?(.+?)\s+to\s+(.+?)[.!]?$/i);
    const field = match && item.fields.find((f) => f.name.toLowerCase() === match[1].toLowerCase());
    if (!match || !field) return null;
    const skip = (state.skippedFields[item.id] ?? []).filter((name) => name !== field.name);
    return edit(`Done. ${field.name} will change to ${match[2]}.`, {
      id: item.id,
      field: { name: field.name, to: match[2] },
      skip,
      mark: match[2],
    });
  }

  const draft = draftOf(item)!;
  const percent = Number(lower.match(/(\d+)\s?(%|percent)/)?.[1]);
  if (percent && item.id === "acme-pricing" && PRICE.test(draft)) {
    if (percent > MAX_DISCOUNT) {
      return say(
        `${percent}% needs Theo’s approval, so I left the draft as it is. Your message asking him is ready to post.`,
        undefined,
        [{ ids: ["acme-deal-desk"] }],
      );
    }
    const cost = Math.round(item.deal.value * (1 - percent / 100)).toLocaleString("en-US");
    const mark = `${percent}% off, which brings the annual cost to $${cost}`;
    // Replacements are functions, because "$1" in a price means something else in a string.
    const changes: Change[] = [{ id: item.id, text: draft.replace(PRICE, () => mark), mark }];
    const theo = state.items.find((a) => a.id === "acme-deal-desk");
    const updatesTheo = theo?.kind === "slack" && !state.outcomes[theo.id];
    if (updatesTheo) {
      const now = `I’m at ${percent}% now`;
      changes.push({ id: theo.id, text: theo.message.replace(/I’m at \d+% now/, now), mark: now });
    }
    return edit(
      `Done. At ${percent}%, the annual cost is $${cost}.${updatesTheo ? " I updated your message to Theo to match." : ""}`,
      ...changes,
    );
  }
  if (/short|trim|cut (it|this)|brief|concise/.test(lower)) {
    const shorter = SHORTER[item.id];
    return shorter && !(item.id in state.edits)
      ? edit("Done. I cut it to the points that matter. Say “undo” to get the longer one back.", { id: item.id, text: shorter })
      : say("I don’t have a shorter version of this one. Tell me what to change, such as “replace tomorrow with Friday”.");
  }
  const swap = raw.match(/^(?:change|replace|swap)\s+["“]?(.+?)["”]?\s+(?:to|with|for)\s+["“]?(.+?)["”]?[.!]?$/i);
  if (swap) {
    const at = draft.toLowerCase().replace(/’/g, "'").indexOf(swap[1].toLowerCase().replace(/’/g, "'"));
    return at < 0
      ? say(`I couldn’t find “${swap[1]}” in this draft.`)
      : edit("Done. I changed it in the draft.", {
          id: item.id,
          text: draft.slice(0, at) + swap[2] + draft.slice(at + swap[1].length),
          mark: swap[2],
        });
  }
  const line = raw.match(/^(?:add|say|mention)\s+(?:that\s+|a line saying\s+)?["“]?(.+?)["”]?[.!]?$/i)?.[1];
  if (line && !/follow.?up|nudge|\bemail\b/i.test(line)) {
    const sentence = `${line.charAt(0).toUpperCase()}${line.slice(1)}${line.endsWith("?") ? "" : "."}`;
    const signOff = draft.lastIndexOf("\n\nMaya");
    const textWithLine =
      signOff < 0 ? `${draft} ${sentence}` : `${draft.slice(0, signOff)}\n\n${sentence}${draft.slice(signOff)}`;
    return edit("Done. I added it at the end.", { id: item.id, text: textWithLine, mark: sentence });
  }
  return null;
}
