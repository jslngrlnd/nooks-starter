/**
 * Seed data for the draft review queue. Fake, but shaped like a real SDR morning:
 * Maya sells Ledgerline (accounts-payable automation) to finance leaders, and her
 * agent drafted 40 cold emails overnight from 4 kinds of signal.
 *
 * A few drafts contain a mistake the evidence reveals (wrong round, wrong
 * company, wrong event). Those carry low confidence, as a real agent's would.
 */

export const CATEGORIES = {
  job_change: { label: "Job change", short: "Job change" },
  funding: { label: "New funding", short: "Funding" },
  pricing_visit: { label: "Pricing page visit", short: "Pricing visit" },
  event_followup: { label: "Event follow-up", short: "Event" },
} as const;

export type Category = keyof typeof CATEGORIES;
export const CATEGORY_ORDER = Object.keys(CATEGORIES) as Category[];

export type Draft = {
  id: string;
  category: Category;
  prospect: { name: string; title: string; company: string };
  subject: string;
  body: string;
  /** Why the agent wrote this email, and where it saw the signal. */
  evidence: { summary: string; source: string; seen: string };
  /** 0–1, as reported by the agent. */
  confidence: number;
  /** What the agent itself was unsure about, if anything. */
  agentNote?: string;
};

export const REP = { name: "Maya Chen", company: "Ledgerline" };

/** Reviews from the past week, so each email type starts with a track record. */
export const HISTORY: Record<Category, { reviewed: number; unedited: number }> = {
  job_change: { reviewed: 18, unedited: 17 },
  funding: { reviewed: 22, unedited: 16 },
  pricing_visit: { reviewed: 14, unedited: 12 },
  event_followup: { reviewed: 25, unedited: 15 },
};

type Seed = Omit<Draft, "id" | "subject" | "body" | "evidence"> & {
  write: (first: string) => { subject: string; body: string };
  evidence: Draft["evidence"];
};

const sign = `\n\nBest,\nMaya`;

const seeds: Seed[] = [
  // ── Job change ──────────────────────────────────────────────
  {
    category: "job_change",
    prospect: { name: "Priya Raman", title: "VP Finance", company: "Linear Freight" },
    evidence: { summary: "Started as VP Finance 3 weeks ago, previously Controller at Brex", source: "LinkedIn", seen: "2 days ago" },
    confidence: 0.94,
    write: (f) => ({
      subject: "First 90 days at Linear Freight",
      body: `Hi ${f},\n\nCongrats on the move to Linear Freight. Most finance leaders I talk to in their first quarter are mapping where the close slows down, and AP is usually near the top.\n\nLedgerline cut invoice processing time by 70% for teams like Brex's. Worth 20 minutes before your plan locks in?${sign}`,
    }),
  },
  {
    category: "job_change",
    prospect: { name: "Daniel Okafor", title: "Controller", company: "Hearth Health" },
    evidence: { summary: "Promoted to Controller last month, at Hearth Health for 4 years", source: "LinkedIn", seen: "4 days ago" },
    confidence: 0.91,
    write: (f) => ({
      subject: "Congrats on Controller",
      body: `Hi ${f},\n\nSaw you stepped up to Controller at Hearth Health. Congrats. Four years in, you probably know exactly which AP steps still run on spreadsheets.\n\nWe help controllers take approvals and matching off their plate in about two weeks. Open to a quick look?${sign}`,
    }),
  },
  {
    category: "job_change",
    prospect: { name: "Sofia Marquez", title: "Head of Finance", company: "Tandem Robotics" },
    evidence: { summary: "Joined as Head of Finance 6 weeks ago, previously at Rippling", source: "LinkedIn", seen: "1 day ago" },
    confidence: 0.89,
    write: (f) => ({
      subject: "Building finance at Tandem",
      body: `Hi ${f},\n\nWelcome to Tandem Robotics. Coming from Rippling, you've seen what a fast close looks like. Rebuilding that at a hardware company with hundreds of suppliers is a different job.\n\nLedgerline handles supplier invoices end to end, POs included. Worth comparing notes?${sign}`,
    }),
  },
  {
    category: "job_change",
    prospect: { name: "Marcus Bell", title: "CFO", company: "Northwind Analytics" },
    evidence: { summary: "Named CFO 2 weeks ago, previously VP Finance at Gusto", source: "Press release", seen: "3 days ago" },
    confidence: 0.92,
    write: (f) => ({
      subject: "New CFO, new close?",
      body: `Hi ${f},\n\nCongrats on the CFO role at Northwind. New CFOs tend to get asked for a faster close in their first board meeting.\n\nAP is the quickest win we see: approvals in Slack, automatic three-way matching, and a clean audit trail. 20 minutes next week?${sign}`,
    }),
  },
  {
    category: "job_change",
    prospect: { name: "Hannah Lee", title: "Director of Accounting", company: "Fable Foods" },
    evidence: { summary: "Joined Fable Foods as Director of Accounting 5 weeks ago, previously at Oatly", source: "LinkedIn", seen: "2 days ago" },
    confidence: 0.58,
    agentNote: "Two Hannah Lees at Fable Foods on LinkedIn. Picked the one with the newer profile.",
    write: (f) => ({
      subject: "Congrats on the move to Fable",
      body: `Hi ${f},\n\nCongrats on joining Fable Foods. After your years at Chobani, you know how messy food-supplier invoices get.\n\nLedgerline reads them automatically, including the odd formats co-packers send. Worth a quick chat?${sign}`,
    }),
  },
  {
    category: "job_change",
    prospect: { name: "Tom Alvarez", title: "VP Finance", company: "Gridline Energy" },
    evidence: { summary: "Started as VP Finance 4 weeks ago, previously Director of FP&A at Stripe", source: "LinkedIn", seen: "today" },
    confidence: 0.9,
    write: (f) => ({
      subject: "Gridline's first finance hire?",
      body: `Hi ${f},\n\nCongrats on joining Gridline Energy. Moving from FP&A at Stripe into a VP role usually means inheriting AP whether you wanted it or not.\n\nWe make that part boring: invoices in, approvals routed, payments out. Open to 20 minutes?${sign}`,
    }),
  },
  {
    category: "job_change",
    prospect: { name: "Aisha Khan", title: "Controller", company: "Brightpath Learning" },
    evidence: { summary: "Joined as Controller 3 weeks ago, previously Senior Manager at Deloitte", source: "LinkedIn", seen: "5 days ago" },
    confidence: 0.88,
    write: (f) => ({
      subject: "From audit to Controller",
      body: `Hi ${f},\n\nCongrats on the Controller role at Brightpath. Coming from Deloitte, you'll spot every AP control gap in week one.\n\nLedgerline gives you approval rules and an audit trail auditors actually like. Worth a look?${sign}`,
    }),
  },
  {
    category: "job_change",
    prospect: { name: "Ben Fischer", title: "Head of Finance", company: "Orbit Labs" },
    evidence: { summary: "Became Head of Finance 7 weeks ago, previously Finance Manager at Orbit Labs", source: "LinkedIn", seen: "1 week ago" },
    confidence: 0.86,
    write: (f) => ({
      subject: "Head of Finance at Orbit",
      body: `Hi ${f},\n\nCongrats on the promotion. Going from running the process to owning finance is usually when the AP backlog becomes your problem.\n\nWe help small finance teams close AP in days, not weeks. Quick chat?${sign}`,
    }),
  },
  {
    category: "job_change",
    prospect: { name: "Grace Liu", title: "VP Finance", company: "Kestrel Security" },
    evidence: { summary: "Started as VP Finance 2 weeks ago, previously Controller at Okta", source: "LinkedIn", seen: "today" },
    confidence: 0.93,
    write: (f) => ({
      subject: "Your first quarter at Kestrel",
      body: `Hi ${f},\n\nCongrats on the move to Kestrel Security. Two weeks in is the right time to decide what not to rebuild by hand.\n\nLedgerline runs AP for finance teams like Okta's. Worth 20 minutes before quarter end?${sign}`,
    }),
  },
  {
    category: "job_change",
    prospect: { name: "Omar Haddad", title: "Controller", company: "Pinecrest Clinics" },
    evidence: { summary: "Joined as Controller 4 weeks ago, previously Assistant Controller at One Medical", source: "LinkedIn", seen: "3 days ago" },
    confidence: 0.87,
    write: (f) => ({
      subject: "Congrats, and a question about AP",
      body: `Hi ${f},\n\nCongrats on joining Pinecrest Clinics. Multi-site clinics tend to have one AP inbox and a dozen approvers, which is where invoices go to wait.\n\nWe route each invoice to the right clinic manager automatically. Worth a look?${sign}`,
    }),
  },

  // ── Funding ─────────────────────────────────────────────────
  {
    category: "funding",
    prospect: { name: "Elena Petrova", title: "CFO", company: "Cobalt Health" },
    evidence: { summary: "Raised a $45M Series B led by Accel", source: "TechCrunch", seen: "2 days ago" },
    confidence: 0.9,
    write: (f) => ({
      subject: "After the Series B",
      body: `Hi ${f},\n\nCongrats on the $45M Series B. Teams usually double headcount after a round like that, and AP volume follows.\n\nLedgerline lets finance scale without adding AP clerks. Worth 20 minutes?${sign}`,
    }),
  },
  {
    category: "funding",
    prospect: { name: "James Whitaker", title: "VP Finance", company: "Atlas Mobility" },
    evidence: { summary: "Raised a $30M Series A led by Index Ventures", source: "Crunchbase", seen: "4 days ago" },
    confidence: 0.55,
    agentNote: "Round size differs between sources ($30M on Crunchbase, $25M in the press release).",
    write: (f) => ({
      subject: "Congrats on the Series B",
      body: `Hi ${f},\n\nCongrats on Atlas Mobility's Series B. Growth rounds usually mean more vendors, more invoices and the same size finance team.\n\nWe help teams like yours absorb that without hiring. Open to a quick look?${sign}`,
    }),
  },
  {
    category: "funding",
    prospect: { name: "Mei Tanaka", title: "Head of Finance", company: "Lumen Bio" },
    evidence: { summary: "Raised a $60M Series C led by General Catalyst", source: "Press release", seen: "1 day ago" },
    confidence: 0.92,
    write: (f) => ({
      subject: "$60M and a lot more invoices",
      body: `Hi ${f},\n\nCongrats on the Series C. Biotech spend scales fast after a round, especially with lab suppliers.\n\nLedgerline matches supplier invoices to POs automatically. Worth comparing notes?${sign}`,
    }),
  },
  {
    category: "funding",
    prospect: { name: "Carlos Mendes", title: "CFO", company: "Verdant Ag" },
    evidence: { summary: "Raised a $22M Series A led by Lowercarbon", source: "TechCrunch", seen: "3 days ago" },
    confidence: 0.88,
    write: (f) => ({
      subject: "Scaling finance after the A",
      body: `Hi ${f},\n\nCongrats on the $22M Series A. This is usually when AP moves from the CEO's inbox to a real process.\n\nWe make that process take a week to set up. Worth a chat?${sign}`,
    }),
  },
  {
    category: "funding",
    prospect: { name: "Rachel Stein", title: "Controller", company: "Pathway Payroll" },
    evidence: { summary: "Raised a $35M Series B led by Bessemer", source: "Crunchbase", seen: "5 days ago" },
    confidence: 0.85,
    write: (f) => ({
      subject: "Post-raise AP question",
      body: `Hi ${f},\n\nCongrats on the Series B. Controllers tell us the month after a raise is when invoice volume jumps and the close slips.\n\nWe help keep it on schedule. 20 minutes next week?${sign}`,
    }),
  },
  {
    category: "funding",
    prospect: { name: "Noah Fitzgerald", title: "VP Finance", company: "Harbor Logistics" },
    evidence: { summary: "Raised a $50M Series C led by Insight Partners", source: "Press release", seen: "today" },
    confidence: 0.91,
    write: (f) => ({
      subject: "Congrats on the Series C",
      body: `Hi ${f},\n\nCongrats on the $50M round. Logistics finance teams we work with process thousands of carrier invoices a month, and most of it can run itself.\n\nWorth 20 minutes to see how?${sign}`,
    }),
  },
  {
    category: "funding",
    prospect: { name: "Isabel Duarte", title: "Head of Finance", company: "Quill Legal" },
    evidence: { summary: "Raised an $18M Series A led by Founders Fund", source: "TechCrunch", seen: "1 week ago" },
    confidence: 0.83,
    write: (f) => ({
      subject: "After the raise",
      body: `Hi ${f},\n\nCongratulations on the funding!!! Exciting times at Quill Legal! I'd love to show you how Ledgerline can totally transform your AP!\n\nDo you have 30 minutes this week?${sign}`,
    }),
  },
  {
    category: "funding",
    prospect: { name: "Victor Huang", title: "CFO", company: "Nimbus Data" },
    evidence: { summary: "Raised a $70M Series C led by Tiger Global", source: "Crunchbase", seen: "2 days ago" },
    confidence: 0.89,
    write: (f) => ({
      subject: "Series C and the close",
      body: `Hi ${f},\n\nCongrats on the $70M Series C. Boards expect a faster close after a round this size.\n\nAP is the fastest place to win back days. Open to a look?${sign}`,
    }),
  },
  {
    category: "funding",
    prospect: { name: "Leah Goldberg", title: "VP Finance", company: "Sprout Kids" },
    evidence: { summary: "Raised a $15M Series A led by Forerunner", source: "Press release", seen: "4 days ago" },
    confidence: 0.87,
    write: (f) => ({
      subject: "Congrats on the Series A",
      body: `Hi ${f},\n\nCongrats on the $15M round. Consumer brands usually add suppliers fast after an A, and invoices pile up with them.\n\nLedgerline keeps AP to a few hours a week. Worth a chat?${sign}`,
    }),
  },
  {
    category: "funding",
    prospect: { name: "Samuel Osei", title: "Controller", company: "Ridgeway Bank" },
    evidence: { summary: "Raised a $40M Series B led by Ribbit Capital", source: "TechCrunch", seen: "3 days ago" },
    confidence: 0.9,
    write: (f) => ({
      subject: "Controls after the Series B",
      body: `Hi ${f},\n\nCongrats on the Series B. For a regulated business, more spend means more approval rules to prove.\n\nWe give you approval workflows with a full audit trail. Worth 20 minutes?${sign}`,
    }),
  },

  // ── Pricing page visit ──────────────────────────────────────
  {
    category: "pricing_visit",
    prospect: { name: "Olivia Grant", title: "Controller", company: "Meridian Hotels" },
    evidence: { summary: "3 visits to the pricing page this week, compared Growth and Enterprise", source: "Website tracking", seen: "yesterday" },
    confidence: 0.84,
    write: (f) => ({
      subject: "Growth or Enterprise?",
      body: `Hi ${f},\n\nNoticed someone at Meridian Hotels has been weighing our Growth and Enterprise plans. Happy to help you pick.\n\nThe main difference for hotel groups is multi-entity support. Want a 15-minute walkthrough?${sign}`,
    }),
  },
  {
    category: "pricing_visit",
    prospect: { name: "Ethan Brooks", title: "VP Finance", company: "Copperleaf Retail" },
    evidence: { summary: "Visited pricing and the NetSuite integration page", source: "Website tracking", seen: "2 days ago" },
    confidence: 0.8,
    write: (f) => ({
      subject: "Ledgerline + NetSuite",
      body: `Hi ${f},\n\nIf NetSuite is part of the decision: our sync is two-way and live in about a day.\n\nHappy to show it running on a retail setup like Copperleaf's. 15 minutes?${sign}`,
    }),
  },
  {
    category: "pricing_visit",
    prospect: { name: "Zoe Martin", title: "Head of Finance", company: "Fieldstone Construction" },
    evidence: { summary: "Visited the pricing page 4 times, downloaded the security overview", source: "Website tracking", seen: "today" },
    confidence: 0.82,
    write: (f) => ({
      subject: "Questions on pricing or security?",
      body: `Hi ${f},\n\nSaw the security overview made it to Fieldstone. Construction teams usually ask about lien waivers and subcontractor invoices next.\n\nWant me to walk through both?${sign}`,
    }),
  },
  {
    category: "pricing_visit",
    prospect: { name: "Lucas Romero", title: "Controller", company: "Bluebird Dental" },
    evidence: { summary: "Visited pricing twice, then started and abandoned a trial signup", source: "Website tracking", seen: "yesterday" },
    confidence: 0.63,
    agentNote: "Visitor matched by company IP only. Not sure it was Lucas.",
    write: (f) => ({
      subject: "Saw you started a trial",
      body: `Hi ${f},\n\nI saw you started signing up for a Ledgerline trial yesterday but didn't finish. Did something get in the way?\n\nHappy to set it up for you.${sign}`,
    }),
  },
  {
    category: "pricing_visit",
    prospect: { name: "Nina Kowalski", title: "VP Finance", company: "Arcadia Games" },
    evidence: { summary: "Visited pricing and the case study for a gaming company", source: "Website tracking", seen: "3 days ago" },
    confidence: 0.81,
    write: (f) => ({
      subject: "How another studio runs AP",
      body: `Hi ${f},\n\nIf the gaming case study was useful: that studio pays 300 contractors a month with one person in AP.\n\nHappy to show how it would look at Arcadia. 15 minutes?${sign}`,
    }),
  },
  {
    category: "pricing_visit",
    prospect: { name: "Felix Wagner", title: "CFO", company: "Summit Outdoor" },
    evidence: { summary: "Visited pricing 3 times and the ROI calculator", source: "Website tracking", seen: "2 days ago" },
    confidence: 0.86,
    write: (f) => ({
      subject: "Your ROI numbers",
      body: `Hi ${f},\n\nSaw the ROI calculator got some use at Summit Outdoor. Happy to check the numbers against what similar retailers actually saw.\n\n15 minutes this week?${sign}`,
    }),
  },
  {
    category: "pricing_visit",
    prospect: { name: "Chloe Dubois", title: "Controller", company: "Larkspur Media" },
    evidence: { summary: "Visited pricing and the approvals feature page", source: "Website tracking", seen: "4 days ago" },
    confidence: 0.79,
    write: (f) => ({
      subject: "Approvals at Larkspur",
      body: `Hi ${f},\n\nIf approvals are the bottleneck: ours run in Slack and email, so approvers never need a login.\n\nWorth a quick demo?${sign}`,
    }),
  },
  {
    category: "pricing_visit",
    prospect: { name: "Ryan Choi", title: "Head of Finance", company: "Tidewater Brewing" },
    evidence: { summary: "Visited pricing twice this week", source: "Website tracking", seen: "today" },
    confidence: 0.77,
    write: (f) => ({
      subject: "Pricing for a brewery",
      body: `Hi ${f},\n\nNoticed Tidewater has been looking at our pricing. For breweries, the plan usually depends on how many distributors invoice you.\n\nHappy to give you a straight number. 10 minutes?${sign}`,
    }),
  },
  {
    category: "pricing_visit",
    prospect: { name: "Ava Patel", title: "VP Finance", company: "Crescent Pharmacy" },
    evidence: { summary: "Visited pricing and the multi-entity page", source: "Website tracking", seen: "yesterday" },
    confidence: 0.83,
    write: (f) => ({
      subject: "Multi-entity AP",
      body: `Hi ${f},\n\nIf you're running AP across several pharmacy entities, that's exactly what our Enterprise plan is built for.\n\nWant a 15-minute walkthrough?${sign}`,
    }),
  },
  {
    category: "pricing_visit",
    prospect: { name: "Jacob Nilsen", title: "Controller", company: "Redwood Property" },
    evidence: { summary: "Visited pricing 5 times in 2 weeks", source: "Website tracking", seen: "3 days ago" },
    confidence: 0.85,
    write: (f) => ({
      subject: "Still weighing it up?",
      body: `Hi ${f},\n\nLooks like Redwood has come back to our pricing a few times. Usually that means a question the page doesn't answer.\n\nWhat would help you decide?${sign}`,
    }),
  },

  // ── Event follow-up ─────────────────────────────────────────
  {
    category: "event_followup",
    prospect: { name: "Laura Bennett", title: "CFO", company: "Keystone Software" },
    evidence: { summary: "Attended our session at SaaStr Annual and asked a question about audit trails", source: "Event attendee list", seen: "1 week ago" },
    confidence: 0.88,
    write: (f) => ({
      subject: "Your audit trail question at SaaStr",
      body: `Hi ${f},\n\nThanks for the audit trail question at our SaaStr session. The short answer is yes: every approval and edit is logged and exportable.\n\nHappy to show you the real thing. 15 minutes?${sign}`,
    }),
  },
  {
    category: "event_followup",
    prospect: { name: "Kevin Murphy", title: "Controller", company: "Prairie Foods" },
    evidence: { summary: "Visited our booth at AFP Annual, badge scanned", source: "Event badge scan", seen: "6 days ago" },
    confidence: 0.74,
    write: (f) => ({
      subject: "Great meeting you at AFP",
      body: `Hi ${f},\n\nThanks for stopping by our booth at AFP. Food distributors usually ask us about invoice matching, so here's the 2-minute version: we match against POs and receipts automatically.\n\nWorth a proper look?${sign}`,
    }),
  },
  {
    category: "event_followup",
    prospect: { name: "Diana Ross", title: "VP Finance", company: "Lattice Health" },
    evidence: { summary: "Registered for our webinar on closing faster, did not attend", source: "Webinar platform", seen: "3 days ago" },
    confidence: 0.69,
    write: (f) => ({
      subject: "Thanks for joining the webinar",
      body: `Hi ${f},\n\nThanks for joining our webinar on closing the books faster. I hope the AP section was useful.\n\nWant to see how it would work at Lattice Health?${sign}`,
    }),
  },
  {
    category: "event_followup",
    prospect: { name: "Henry Clarke", title: "CFO", company: "Bramble Home" },
    evidence: { summary: "Attended our dinner in Austin for finance leaders", source: "Event RSVP list", seen: "5 days ago" },
    confidence: 0.86,
    write: (f) => ({
      subject: "Good to meet you in Austin",
      body: `Hi ${f},\n\nGood to meet you at the dinner in Austin. You mentioned month-end takes your team two full weeks. AP is usually where we can win back the most.\n\nWorth a follow-up?${sign}`,
    }),
  },
  {
    category: "event_followup",
    prospect: { name: "Megan Shaw", title: "Head of Finance", company: "Clearwater Studios" },
    evidence: { summary: "Badge scanned at our booth at SaaStr Annual", source: "Event badge scan", seen: "1 week ago" },
    confidence: 0.71,
    write: (f) => ({
      subject: "Following up from SaaStr",
      body: `Hi ${f},\n\nGreat chatting at SaaStr! As promised, here's more on how Ledgerline automates AP.\n\nWould a 20-minute demo help?${sign}`,
    }),
  },
  {
    category: "event_followup",
    prospect: { name: "Paul Nguyen", title: "Controller", company: "Ironclad Manufacturing" },
    evidence: { summary: "Attended our workshop at the CFO Leadership Council", source: "Event attendee list", seen: "4 days ago" },
    confidence: 0.83,
    write: (f) => ({
      subject: "The workshop, and your supplier invoices",
      body: `Hi ${f},\n\nThanks for coming to our workshop at the CFO Leadership Council. Manufacturers there kept raising the same problem: supplier invoices that don't match the PO.\n\nWe handle those automatically. Worth 20 minutes?${sign}`,
    }),
  },
  {
    category: "event_followup",
    prospect: { name: "Julia Romano", title: "VP Finance", company: "Vista Travel" },
    evidence: { summary: "Watched the recording of our close-faster webinar for 40 minutes", source: "Webinar platform", seen: "2 days ago" },
    confidence: 0.84,
    write: (f) => ({
      subject: "The webinar recording",
      body: `Hi ${f},\n\nGlad the close-faster webinar was worth 40 minutes of your time. Travel companies usually ask about paying vendors in multiple currencies next.\n\nWant to see that part?${sign}`,
    }),
  },
  {
    category: "event_followup",
    prospect: { name: "Sean O'Brien", title: "CFO", company: "Cascade Fitness" },
    evidence: { summary: "Visited our booth at AFP Annual, badge scanned", source: "Event badge scan", seen: "6 days ago" },
    confidence: 0.52,
    agentNote: "Badge scan has no notes. Event may be wrong: Sean also RSVP'd to the Austin dinner.",
    write: (f) => ({
      subject: "Great to see you in Austin",
      body: `Hi ${f},\n\nGreat to see you at our dinner in Austin. Following up on the conversation about multi-location AP for gyms.\n\nWorth a proper look?${sign}`,
    }),
  },
  {
    category: "event_followup",
    prospect: { name: "Amara Johnson", title: "Controller", company: "Northstar Credit Union" },
    evidence: { summary: "Asked for slides after our session at Money20/20", source: "Event attendee list", seen: "1 week ago" },
    confidence: 0.87,
    write: (f) => ({
      subject: "Slides from Money20/20",
      body: `Hi ${f},\n\nHere are the slides from our Money20/20 session, as you asked. Slide 12 covers approval controls, which credit unions ask about most.\n\nHappy to walk through it live.${sign}`,
    }),
  },
  {
    category: "event_followup",
    prospect: { name: "Liam Carter", title: "Head of Finance", company: "Pebble Pets" },
    evidence: { summary: "Attended our webinar on AP automation", source: "Webinar platform", seen: "5 days ago" },
    confidence: 0.8,
    write: (f) => ({
      subject: "After the AP webinar",
      body: `Hi ${f},\n\nThanks for joining our AP automation webinar. For a pet brand with lots of small suppliers, the quickest win is usually invoice capture.\n\nWorth 15 minutes?${sign}`,
    }),
  },
];

export const DRAFTS: Draft[] = seeds.map(({ write, ...seed }, i) => ({
  ...seed,
  id: `d_${String(i + 1).padStart(2, "0")}`,
  ...write(seed.prospect.name.split(" ")[0]),
}));
