# Relay: reviewing 20 approvals in a 10-minute break

## Problem statement

Maya, an Account Executive with 10 minutes between calls, needs to know which of 20 approvals deserve her judgment, because a flat list makes a risky buyer email look like a routine CRM update.

**A win:** the important approvals are decided, and the rest are cleared or deliberately left for later.

## Target user

- **Primary: Maya, Account Executive.** On calls all day, with admin in the gaps. Wants to keep deals moving and hit quota. Frustrated that checking the agent's work can take as long as doing it.
- **Supporting: sales manager.** Relies on accurate deal data to forecast.
- **Supporting: prospect.** Receives the output, and only notices when it's wrong.

## Jobs to be done

| Who | When… | I want to… | So I can… | Answered by |
| --- | --- | --- | --- | --- |
| Maya (main) | I get 10 minutes between calls | see what needs me now and what can wait | move my biggest deals first | Welcome summary, ranked list, `approval_decided` |
| Maya (hands busy) | I'm walking to my next call | answer out loud | clear an item without typing | Voice replies, `voice_finished` |
| Maya (emotional) | an agent writes in my name | see what it's unsure about | approve without dread | Certainty flag, `flag_opened` |
| Maya (social) | a message reaches a buyer or my team | have it sound like me | protect my credibility | Draft editor, `draft_edited` |
| Maya (follow-up) | the timing isn't right | schedule it or set it aside | come back without keeping a list in my head | Send later, snooze and the Later list, `view_opened` |
| Maya (teaching) | I correct the same thing twice | tell Relay once | stop repeating myself | Chat, Learned rules, `rule_saved` |
| Sales manager | I prepare the forecast | trust the CRM changes | call the number confidently | Field-by-field approval, `field_decided` |

## Current journey

Assumes a flat list today. Not checked with reps.

| Step | What Maya does | Pain point | Severity |
| --- | --- | --- | --- |
| 1. Arrive | Opens Relay at 3:30 | 20 items, no starting point | H |
| 2. Scan | Reads titles top to bottom | High-stakes items look like routine ones | H |
| 3. Recall | Reopens the call or thread | Rebuilds context every time | H |
| 4. Judge | Looks for mistakes | Relay doesn't say what it guessed | H |
| 5. Fix | Edits items one by one | Repeats the same correction | M |
| 6. Leave | Joins the next call | Doesn't know what's still pending | M |

## Ecosystem

```mermaid
flowchart LR
  S[Calls, email, Slack, CRM] -->|signals| R[Relay]
  R -->|drafts, reasons, flags| Q[Ranked approvals]
  Q -->|review| M[Maya]
  M -->|approve, edit, snooze, reject| Q
  M <-->|chat| R
  Q -->|approved email| P[Prospect]
  Q -->|approved message| T[Deal team in Slack]
  Q -->|approved fields| C[CRM]
  C -->|forecast data| G[Sales manager]
```

## Landscape

From memory, not checked against current products.

| Product | Pattern to borrow or avoid |
| --- | --- |
| Superhuman | **Borrow:** keyboard triage that moves you to the next item |
| Gong, Outreach | **Avoid:** lists where everything looks urgent (unsure of current UI) |
| GitHub pull requests | **Borrow:** diffs, approved part by part |
| Cursor, Claude Code | **Borrow:** chat that edits in place. **Avoid:** unread "accept all". |

## Opportunity areas

1. **Spend attention where it counts (picked).** How might we focus Maya's 10 minutes on the few approvals that need judgment, and clear the rest safely?
2. **Review by deal.** How might we let Maya decide once per deal, not once per item?
3. **Steer by conversation.** How might we let Maya correct many items with one sentence?

**Why the first:** it addresses three of the four high-severity pains (steps 1, 2 and 4). We still borrow deal context on every approval and chat for bulk changes.

### Direction

| Direction | Trade-off |
| --- | --- |
| **Assistant first, inbox behind it (picked)** | Relay greets Maya, sums up the day and brings her one prepared item at a time. She answers by typing, talking or tapping. Costs one click to see everything. |
| Ranked inbox with chat | Our previous version. Good overview, but 20 decisions and a chat at once was overwhelming. Now sits behind "View all". |
| Large rows | Our first version. Hid the queue and the actions. |

### The conversation

1. **Welcome.** What's due before the next call, what's due today, and what can wait. One click snoozes what can wait, because it's the biggest relief with the least risk.
2. **One item, one question.** Relay shows what it wrote and asks about its guess first, then whether to send.
3. **Any reply works.** "Yes", "leave Lena out", "make it 10%", "why?", "skip". "Yes" only sends when Relay's last question was whether to send.
4. **The next item follows.** Undo and "View all" stay in reach.

### How it works

| Signal | What it controls | Rule |
| --- | --- | --- |
| Risk | The group | Cost of a mistake: **Needs your judgment**, **Quick check** or **Routine** |
| Importance | The order within a group | Soonest first, then the largest deal |
| Certainty | A flag on the item | What Relay guessed, such as "Elena only said 'end of quarter'". Never a percentage. |

Only Routine can be approved as a group. Anything flagged is never Routine.

### How Relay learns

1. **Maya acts or gives an instruction**, in the conversation or in the inbox chat.
2. **Relay spots a pattern and asks.** Two corrected guesses, two routine approvals or two snoozes on one deal each prompt one suggestion.
3. **Maya confirms.** Relay never learns silently, and she can see and remove every rule.
4. **Relay prepares, Maya approves.** It can draft, plan and propose. It never sends on its own.

## Success metrics

| Metric | Event | How it's calculated |
| --- | --- | --- |
| **North Star: priorities cleared in 10 minutes** | `welcome_viewed`, `priority_cleared` | Sessions where every "Needs your judgment" item is decided (snoozing counts) within 10 minutes of session start ÷ sessions that saw the welcome |
| Time to first decision (time-to-intent) | first `approval_decided` | Median time from session start |
| Edited before approval | `approval_decided` with `edited: true` | Edited approvals ÷ all approvals, sent now or scheduled |
| Chat requests that worked | `chat_message_sent`, `chat_command_applied` | Commands applied ÷ messages sent |
| Suggestions accepted | `suggestion_shown`, `suggestion_accepted`, `suggestion_dismissed` | Accepted ÷ shown. If most are dismissed, Relay is adding noise. |
| Decided from the welcome | `approval_decided` with `place`, `via` | Decisions made in the conversation ÷ all decisions, by voice, typing and clicking |
| **Guardrail: flags approved unread**, under 10% | `approval_decided` with `flagged: true`, `flagChecked: false` | Flagged items approved before the flag was on screen for 2 seconds ÷ flagged items approved |

**Funnel:** `page_view` → `welcome_viewed` → `approval_decided` → `priority_cleared`

Without the guardrail, rubber-stamping would look like success. Undone decisions (`decision_undone`) don't count towards any of these except time to first decision and the funnel.

## Scope

For a 40-minute build.

- **In:** a welcome with a day summary, a guided conversation, and voice replies through the browser; 20 approvals across all three types; ranked groups and flags; approve, reject, snooze, undo; scheduled sending; Later and Done lists; field-by-field CRM approval; scripted chat that changes the list, edits drafts, plans the day and saves rules; a full review and edit view for email.
- **Out:** Relay speaking out loud, real sending, integrations, a live chat model, full Slack and CRM views, ranking settings, rules that change future drafts, mobile.
- **Riskiest assumption:** that Maya trusts Relay's ranking. One risky item under Routine breaks it, so every item shows why it's in its group.
