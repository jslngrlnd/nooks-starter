/** Seeded approvals for Maya's 3:30 pm break on Tuesday, December 15. */

export type Group = "judgment" | "check" | "routine";
export type Kind = "email" | "slack" | "crm";

export type Deal = {
  id: string;
  company: string;
  /** US dollars a year. */
  value: number;
  stage: string;
  contact: { name: string; title: string; email: string };
};

export type Message = { from: string; when: string; text: string };
export type Field = { name: string; from: string; to: string };

/** Something Relay guessed. `quote` is the exact text in the draft it applies to. */
export type Flag = { label: string; quote: string; detail: string };

type Base = {
  id: string;
  deal: Deal;
  group: Group;
  title: string;
  /** What triggered it. */
  whyNow: string;
  /** Why Relay put it in this group. */
  whyHere: string;
  /** Hours until it matters. Sets the order within a group, then deal value does. */
  dueInHours: number;
  due: string;
  flag?: Flag;
};

export type EmailApproval = Base & {
  kind: "email";
  to: string;
  subject: string;
  body: string;
  /** The line of the body that matters most. */
  excerpt: string;
  thread: Message[];
};
export type SlackApproval = Base & {
  kind: "slack";
  channel: string;
  message: string;
  thread: Message[];
};
export type CrmApproval = Base & { kind: "crm"; record: string; fields: Field[] };

export type Approval = EmailApproval | SlackApproval | CrmApproval;

/** `approvalId` is the one approval that has to go out before the call. */
export const NEXT_CALL = { company: "Northwind Freight", time: "3:40", approvalId: "northwind-agenda" };

export const GROUPS: { id: Group; name: string }[] = [
  { id: "judgment", name: "Needs your judgment" },
  { id: "check", name: "Quick check" },
  { id: "routine", name: "Routine" },
];

const halden: Deal = {
  id: "halden",
  company: "Halden Health",
  value: 240_000,
  stage: "Security review",
  contact: { name: "Priya Raman", title: "VP Operations", email: "priya.raman@haldenhealth.example" },
};
const acme: Deal = {
  id: "acme",
  company: "Acme",
  value: 184_000,
  stage: "Negotiation",
  contact: { name: "Dana Whitfield", title: "CFO", email: "dana.whitfield@acme.example" },
};
const corvid: Deal = {
  id: "corvid",
  company: "Corvid Logistics",
  value: 128_000,
  stage: "Contract",
  contact: { name: "Elena Sorokina", title: "VP Sales", email: "elena.sorokina@corvid.example" },
};
const quillon: Deal = {
  id: "quillon",
  company: "Quillon Bank",
  value: 310_000,
  stage: "Discovery",
  contact: { name: "Henrik Voss", title: "SVP Revenue", email: "henrik.voss@quillon.example" },
};
const brightloom: Deal = {
  id: "brightloom",
  company: "Brightloom",
  value: 72_000,
  stage: "Proposal",
  contact: { name: "Marcus Teo", title: "Head of RevOps", email: "marcus.teo@brightloom.example" },
};
const northwind: Deal = {
  id: "northwind",
  company: "Northwind Freight",
  value: 96_000,
  stage: "Evaluation",
  contact: { name: "Sam Okonkwo", title: "Director of Sales", email: "sam.okonkwo@northwind.example" },
};
const fernway: Deal = {
  id: "fernway",
  company: "Fernway Foods",
  value: 54_000,
  stage: "Evaluation",
  contact: { name: "Amara Diallo", title: "Director of Sales", email: "amara.diallo@fernway.example" },
};
const tessel: Deal = {
  id: "tessel",
  company: "Tessel",
  value: 38_000,
  stage: "Discovery",
  contact: { name: "Jonah Pike", title: "Sales Ops Manager", email: "jonah.pike@tessel.example" },
};

export const DEALS: readonly Deal[] = [halden, acme, corvid, quillon, brightloom, northwind, fernway, tessel];

const approvals: Approval[] = [
  /* Needs your judgment */
  {
    id: "halden-security",
    kind: "email",
    deal: halden,
    group: "judgment",
    title: "Answer Priya’s security questions",
    whyNow: "Priya emailed at 1:12 asking for this before her 5:00 review.",
    whyHere: "Makes a compliance claim to a buyer",
    dueInHours: 1.5,
    due: "By 5:00 today",
    flag: {
      label: "Relay couldn’t confirm the report date",
      quote: "current through March",
      detail:
        "The newest SOC 2 report in your shared drive ends in December. Relay assumed the renewal is done, because Security mentioned it in Slack last week.",
    },
    to: halden.contact.email,
    subject: "Re: Security questions before 5:00",
    excerpt: "Our SOC 2 Type II report is current through March, and I’ve attached it here.",
    body: `Hi Priya,

Here are the three answers you need for the 5:00 review.

Our SOC 2 Type II report is current through March, and I’ve attached it here. Call recordings are encrypted at rest and in transit. You choose how long we keep them, from 30 days up to two years.

If your team wants to go deeper, our security lead can join a call tomorrow morning.

Maya`,
    thread: [
      { from: "Maya", when: "Friday, 4:20 pm", text: "Happy to help with the review. Send me whatever your security team needs and I’ll turn it around fast." },
      { from: "Priya Raman", when: "Today, 1:12 pm", text: "Review got moved up to 5 today. Can you confirm SOC 2 status, encryption for recordings, and your retention policy? They won’t sign off without all three." },
    ],
  },
  {
    id: "acme-pricing",
    kind: "email",
    deal: acme,
    group: "judgment",
    title: "Send Dana the revised pricing",
    whyNow: "On your 11:00 call, you told Dana she’d have a number today.",
    whyHere: "Commits you to a price",
    dueInHours: 2.5,
    due: "Today",
    flag: {
      label: "Relay chose the discount",
      quote: "12% off",
      detail:
        "Dana asked for “something closer to 15”, and you said you’d check. Relay used 12% because it’s the most you can offer without deal desk approval.",
    },
    to: acme.contact.email,
    subject: "Revised pricing for Acme",
    excerpt: "For a two-year term, we can do 12% off, which brings the annual cost to $161,920.",
    body: `Hi Dana,

Thanks for being direct about the budget this morning. Here’s where I landed.

For a two-year term, we can do 12% off, which brings the annual cost to $161,920. Onboarding for all 85 reps is included, and the price holds for both years.

If that works, I can have paperwork to you tomorrow. If it doesn’t, tell me what number would.

Maya`,
    thread: [
      { from: "Dana Whitfield", when: "Yesterday, 9:05 am", text: "Before tomorrow’s call: $184k is above what I set aside for this. I need to see some movement to keep it in this year’s budget." },
      { from: "Maya", when: "Yesterday, 9:40 am", text: "Understood. Let’s talk it through at 11 tomorrow and I’ll come with options." },
    ],
  },
  {
    id: "corvid-forecast",
    kind: "crm",
    deal: corvid,
    group: "judgment",
    title: "Move Corvid into this quarter’s forecast",
    whyNow: "On your 1:30 call, Elena said legal has the contract.",
    whyHere: "Changes the number your manager reports",
    dueInHours: 2.5,
    due: "By 6:00 today",
    flag: {
      label: "Relay guessed the close date",
      quote: "Dec 31",
      detail: "Elena only said “end of quarter”. She didn’t say whether legal can finish over the holidays.",
    },
    record: "Corvid Logistics, new business",
    fields: [
      { name: "Close date", from: "Jan 29", to: "Dec 31" },
      { name: "Forecast", from: "Best case", to: "Commit" },
      { name: "Amount", from: "$142,000", to: "$128,000" },
    ],
  },
  {
    id: "quillon-intro",
    kind: "email",
    deal: quillon,
    group: "judgment",
    title: "Introduce yourself to Henrik",
    whyNow: "Your contact at Quillon, Ines, offered to connect you this morning.",
    whyHere: "First message to a senior buyer",
    dueInHours: 24,
    due: "Tomorrow",
    to: quillon.contact.email,
    subject: "Ines suggested we talk",
    excerpt: "Ines told me new reps take about seven months to hit quota, and that you want it under four.",
    body: `Hi Henrik,

Ines Marchetti suggested I write to you directly.

Ines told me new reps take about seven months to hit quota, and that you want it under four. We’ve worked on that same problem with two other regional banks, and I’d like to show you what changed for them.

Do you have 20 minutes on Thursday or Friday?

Maya`,
    thread: [
      { from: "Ines Marchetti", when: "Today, 8:48 am", text: "Henrik owns the budget for this. Write to him directly and mention me. Keep it short, he reads everything on his phone." },
    ],
  },
  {
    id: "brightloom-nudge",
    kind: "email",
    deal: brightloom,
    group: "judgment",
    title: "Restart the conversation with Marcus",
    whyNow: "Marcus hasn’t replied since you sent the proposal eight days ago.",
    whyHere: "Names a competitor",
    dueInHours: 48,
    due: "This week",
    to: brightloom.contact.email,
    subject: "Still comparing us with Dialstack?",
    excerpt: "If Dialstack is ahead, I’d rather hear why now than guess.",
    body: `Hi Marcus,

You mentioned the team was looking at Dialstack alongside us. If Dialstack is ahead, I’d rather hear why now than guess.

If it’s the Salesforce sync, that changed last week and I can show you in ten minutes. If it’s something else, tell me and I’ll give you a straight answer.

Maya`,
    thread: [
      { from: "Maya", when: "Dec 7, 10:15 am", text: "Proposal attached, with the Salesforce scope we discussed on page 3. What would you need to see to make a decision this month?" },
    ],
  },

  /* Quick check */
  {
    id: "northwind-agenda",
    kind: "email",
    deal: northwind,
    group: "check",
    title: "Send Sam the agenda for your 3:40 call",
    whyNow: "The call starts in 10 minutes and has no agenda.",
    whyHere: "Goes to a buyer, with nothing sensitive in it",
    dueInHours: 0.1,
    due: "Before 3:40",
    flag: {
      label: "Relay isn’t sure Lena is joining",
      quote: "you and Lena",
      detail: "Lena Brandt was on the last call, but she hasn’t accepted this invite.",
    },
    to: northwind.contact.email,
    subject: "Agenda for 3:40",
    excerpt: "Looking forward to seeing you and Lena at 3:40.",
    body: `Hi Sam,

Looking forward to seeing you and Lena at 3:40. Three things I’d like to cover:

1. How the pilot group did in week two
2. What your dispatch team needs from reporting
3. Who else should see this before January

Anything to add?

Maya`,
    thread: [
      { from: "Sam Okonkwo", when: "Thursday, 2:30 pm", text: "Tuesday at 3:40 works. The pilot group has opinions, so let’s leave time for that." },
    ],
  },
  {
    id: "acme-deal-desk",
    kind: "slack",
    deal: acme,
    group: "check",
    title: "Ask Theo if you can go to 15%",
    whyNow: "Dana asked for more than you can approve on your own.",
    whyHere: "Internal, but it affects pricing",
    dueInHours: 2.5,
    due: "Today",
    channel: "#deal-acme",
    message:
      "@Theo Dana at Acme is asking for close to 15% on a two-year term ($184k list). I’m at 12% now. If she pushes back, do I have room to go to 15?",
    thread: [
      { from: "Theo Barros", when: "Yesterday, 3:10 pm", text: "Anything over 12% on Acme comes through me. I’m around until 6 tomorrow." },
    ],
  },
  {
    id: "halden-review",
    kind: "crm",
    deal: halden,
    group: "check",
    title: "Record Halden’s new review date",
    whyNow: "Priya’s email moved the security review to today.",
    whyHere: "Your manager is watching this deal",
    dueInHours: 4,
    due: "Today",
    record: "Halden Health, new business",
    fields: [
      { name: "Security review", from: "Dec 17", to: "Dec 15" },
      { name: "Next step", from: "Send security overview", to: "Get the review outcome from Priya" },
    ],
  },
  {
    id: "corvid-legal",
    kind: "email",
    deal: corvid,
    group: "check",
    title: "Confirm Thursday’s legal call with Elena",
    whyNow: "You agreed the time on your 1:30 call.",
    whyHere: "Repeats what you already agreed",
    dueInHours: 24,
    due: "Tomorrow",
    to: corvid.contact.email,
    subject: "Thursday at 10:00 with legal",
    excerpt: "Confirming Thursday at 10:00 with your legal team and ours.",
    body: `Hi Elena,

Confirming Thursday at 10:00 with your legal team and ours. The only open items I have are the liability cap and the renewal notice period.

If your team has others, send them over and we’ll come prepared.

Maya`,
    thread: [
      { from: "Elena Sorokina", when: "Yesterday, 5:30 pm", text: "Legal has the contract. Let’s find a time this week to get both sides in a room." },
    ],
  },
  {
    id: "quillon-champion",
    kind: "crm",
    deal: quillon,
    group: "check",
    title: "Add Ines as your champion at Quillon",
    whyNow: "Ines offered to introduce you to Henrik.",
    whyHere: "Relay’s reading of the relationship",
    dueInHours: 24,
    due: "Tomorrow",
    record: "Quillon Bank, new business",
    fields: [
      { name: "Champion", from: "Empty", to: "Ines Marchetti" },
      { name: "Economic buyer", from: "Empty", to: "Henrik Voss" },
    ],
  },
  {
    id: "fernway-recap",
    kind: "email",
    deal: fernway,
    group: "check",
    title: "Send Amara a recap of today’s call",
    whyNow: "Your 2:15 call ended without a written recap.",
    whyHere: "Goes to a buyer, and repeats the call",
    dueInHours: 24,
    due: "Tomorrow",
    flag: {
      label: "Relay guessed the start month",
      quote: "a March start",
      detail: "Amara said “sometime in spring”. March came from the planning doc she shared.",
    },
    to: fernway.contact.email,
    subject: "Recap and next steps",
    excerpt: "We’re working toward a March start with the Denver team first.",
    body: `Hi Amara,

Thanks for the time today. Here’s what I heard:

We’re working toward a March start with the Denver team first. You’d like a reference from another food distributor, and you need a cost for 40 seats.

I’ll send both by Friday. Did I miss anything?

Maya`,
    thread: [
      { from: "Amara Diallo", when: "Today, 12:02 pm", text: "See you at 2:15. I’ve shared our planning doc so you have the background." },
    ],
  },
  {
    id: "tessel-demo",
    kind: "slack",
    deal: tessel,
    group: "check",
    title: "Ask Leo to set up Tessel’s demo",
    whyNow: "Jonah asked to see the product with his own call data.",
    whyHere: "Uses a teammate’s time",
    dueInHours: 48,
    due: "This week",
    channel: "Leo Fontaine",
    message:
      "Could you set up a demo workspace for Tessel by Friday? Jonah wants to see it with their own call data. He’s sending about 200 recordings tomorrow.",
    thread: [
      { from: "Leo Fontaine", when: "Monday, 11:20 am", text: "I have room for one more demo build this week if you need it." },
    ],
  },

  /* Routine */
  {
    id: "acme-next-step",
    kind: "crm",
    deal: acme,
    group: "routine",
    title: "Update Acme’s next step",
    whyNow: "Your 11:00 call with Dana ended.",
    whyHere: "Logs what happened",
    dueInHours: 24,
    due: "Tomorrow",
    record: "Acme, new business",
    fields: [
      { name: "Next step", from: "Pricing call with Dana", to: "Dana reviews revised pricing" },
      { name: "Last contacted", from: "Dec 14", to: "Dec 15" },
    ],
  },
  {
    id: "halden-summary",
    kind: "slack",
    deal: halden,
    group: "routine",
    title: "Tell the Halden team the review moved",
    whyNow: "Priya’s email changed the date.",
    whyHere: "Internal update",
    dueInHours: 24,
    due: "Tomorrow",
    channel: "#deal-halden",
    message: "Halden’s security review moved up to 5:00 today. I’m answering Priya’s three questions now and will post the outcome here.",
    thread: [{ from: "Nadia Rahimi", when: "Friday, 4:45 pm", text: "Shout if the security team needs anything from us before Thursday." }],
  },
  {
    id: "corvid-channel",
    kind: "slack",
    deal: corvid,
    group: "routine",
    title: "Share the legal call time with the Corvid team",
    whyNow: "You agreed the time with Elena.",
    whyHere: "Internal update",
    dueInHours: 24,
    due: "Tomorrow",
    channel: "#deal-corvid",
    message: "Legal call with Corvid is Thursday at 10:00. Open items are the liability cap and the renewal notice period.",
    thread: [{ from: "Grace Lindgren", when: "Yesterday, 5:50 pm", text: "I can join any time Thursday before noon." }],
  },
  {
    id: "northwind-company",
    kind: "crm",
    deal: northwind,
    group: "routine",
    title: "Fill in Northwind’s company details",
    whyNow: "Two fields have been empty since the first call.",
    whyHere: "Public information",
    dueInHours: 48,
    due: "This week",
    record: "Northwind Freight, account",
    fields: [
      { name: "Industry", from: "Empty", to: "Freight and logistics" },
      { name: "Employees", from: "Empty", to: "1,200" },
    ],
  },
  {
    id: "brightloom-title",
    kind: "crm",
    deal: brightloom,
    group: "routine",
    title: "Correct Marcus’s job title",
    whyNow: "His email signature changed.",
    whyHere: "Copied from his signature",
    dueInHours: 48,
    due: "This week",
    record: "Marcus Teo, contact",
    fields: [{ name: "Title", from: "RevOps Manager", to: "Head of RevOps" }],
  },
  {
    id: "fernway-notes",
    kind: "slack",
    deal: fernway,
    group: "routine",
    title: "Post call notes for the Fernway team",
    whyNow: "Your 2:15 call with Amara ended.",
    whyHere: "Internal update",
    dueInHours: 48,
    due: "This week",
    channel: "#deal-fernway",
    message: "Good call with Amara today. Denver would go first. She wants a food distributor reference and a cost for 40 seats, both due Friday.",
    thread: [{ from: "Nadia Rahimi", when: "Today, 1:55 pm", text: "Good luck at 2:15. Curious what they say about Denver." }],
  },
  {
    id: "tessel-recording",
    kind: "email",
    deal: tessel,
    group: "routine",
    title: "Send Jonah the call recording",
    whyNow: "He asked for it at the end of your 10:00 call.",
    whyHere: "He asked for exactly this",
    dueInHours: 48,
    due: "This week",
    to: tessel.contact.email,
    subject: "Recording from this morning",
    excerpt: "Here’s the recording from this morning.",
    body: `Hi Jonah,

Here’s the recording from this morning. The part about call routing starts at 14:20.

Maya`,
    thread: [{ from: "Jonah Pike", when: "Today, 10:41 am", text: "Good session. Can you send the recording? I want to share the routing part with my team." }],
  },
  {
    id: "tessel-date",
    kind: "crm",
    deal: tessel,
    group: "routine",
    title: "Set Tessel’s next step date",
    whyNow: "Jonah agreed to a Friday demo.",
    whyHere: "Logs what happened",
    dueInHours: 48,
    due: "This week",
    record: "Tessel, new business",
    fields: [{ name: "Next step date", from: "Empty", to: "Dec 18" }],
  },
];

/** By risk group, then soonest first, then the largest deal. */
const byPriority = (a: Approval, b: Approval) =>
  GROUPS.findIndex((g) => g.id === a.group) - GROUPS.findIndex((g) => g.id === b.group) ||
  a.dueInHours - b.dueInHours ||
  b.deal.value - a.deal.value;

export const APPROVALS: readonly Approval[] = approvals.toSorted(byPriority);

export const formatValue = (value: number) => `$${Math.round(value / 1000)}k`;
