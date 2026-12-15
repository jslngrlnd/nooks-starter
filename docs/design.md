# Draft review queue

> Practice run 1 · interview mode · SDR, cold outbound

## Problem statement

An SDR who starts the day with 40 agent-drafted emails needs to clear them fast without sending anything embarrassing, because today every approve or reject disappears: the agent never earns more autonomy, so review time never goes down.

## Target user

- **Primary: Maya, SDR, 7 months in.** Quota of 12 meetings a month. At 9:00 she has 40 drafts and a call block at 10:00.
  - *Frustrated by:* not knowing why a draft exists, checking LinkedIn and the CRM for every one, making the same edit again and again, and rejects that teach the agent nothing.
  - *Success:* queue cleared by 9:25, nothing embarrassing sent, and "job change" emails earn auto-send.
- **SDR manager:** sets the auto-send policy and watches quality.
- **RevOps admin:** configures the agent, guardrails and deliverability.

## Jobs to be done

| Who | When… | I want to… | So I can… | Where the build answers it |
| --- | --- | --- | --- | --- |
| **Maya (main job)** | I sit down at 9:00 with 40 drafts and a call block at 10:00 | clear them quickly, catching the few that are wrong | start calling on time without embarrassing myself with a prospect | Evidence on every card; **A / E / R** keys |
| Maya (emotional) | I'm about to send an email in my name that I didn't write | feel sure the facts are right without checking 3 tabs | trust what goes out under my name | Trigger, source and confidence, plus the agent's note |
| Maya (social) | my manager reviews my outreach | show my approvals were judgment, not rubber-stamping | be seen as careful, and earn more autonomy | Reject reasons; the under-3-second guardrail |
| SDR manager | an email type has been reliable for weeks | let the agent send it without review | give my team hours back without risking the brand | Trust meter with a 90% line; `autosend_enabled` |

## Landscape

| Product | Type | Borrow or avoid |
| --- | --- | --- |
| Outreach / Salesloft email tasks | Direct | **Borrow** one key that sends and moves to the next. **Avoid** a bare list with no "why". |
| AI SDRs like 11x and Artisan *(current UX unverified)* | Direct | **Avoid** all-or-nothing autonomy with no earned middle step. |
| Superhuman | Adjacent | **Borrow** keyboard-first triage: every action is one key. |
| GitHub pull request review | Adjacent | **Borrow** approve or request changes with a reason, so feedback is structured. |

## Current journey

| Step | What they do | Pain point | Severity |
| --- | --- | --- | --- |
| 1 | Open the queue at 9:00 | 40 drafts, nothing grouped or prioritized | M |
| 2 | Read a draft | Can't see why this person, why now | H |
| 3 | Check facts in LinkedIn or the CRM | Switching tabs, about a minute per draft | H |
| 4 | Edit | The same fix (opener, tone) over and over | M |
| 5 | Approve or reject | No reason captured, so the agent doesn't learn | H |
| 6 | End of week | No evidence of which email types are safe, so autonomy stays flat | H |

## Ecosystem

```mermaid
flowchart TD
  signals[(Signals: CRM, LinkedIn, web visits)] -->|trigger| agent[Agent]
  agent -->|draft + evidence + confidence| queue[Review queue]
  queue --> rep[SDR]
  rep -->|approve| seq[Sequencer] -->|send| prospect[Prospect]
  rep -->|edit or reject + reason| agent
  queue -->|trust score per email type| manager[SDR manager]
  manager -->|turn on auto-send| agent
  agent -.->|auto-send, earned types only| seq
```

## Opportunity areas

1. How might we show why each draft exists, so a rep can verify it in seconds without leaving the queue?
2. How might we let reps approve similar high-confidence drafts in one pass?
3. **How might we turn every approve, edit and reject into a trust score per email type that earns auto-send?**

**We're picking 3**, with the evidence from 1 on every draft card. It matches what "done" means (an email type earns auto-send), it's what a task queue like Outreach doesn't do, and every review decision becomes evidence we can measure.

## Success metrics

Every event carries `draftId` and `category` (the email type).

| Metric | Event | How it's calculated |
| --- | --- | --- |
| **North Star: unedited approval rate** | `draft_approved` (`edited`), `draft_rejected` | Approved with no edits ÷ all decisions, per email type |
| Time to first send (time-to-intent) | first `draft_approved` (`intent: true`) | Median time from session start |
| Approvals per minute | `draft_approved` | Approvals ÷ minutes from first to last decision |
| Edit rate | `draft_approved` (`edited`) | Edited approvals ÷ all approvals |
| Rejects by reason | `draft_rejected` (`reason`) | Count by reason: wrong fact, wrong tone, bad timing, wrong person |
| Guardrail: rubber-stamping | `draft_approved` (`msOnDraft`) | Share of approvals made in under 3 seconds |
| Funnel | `page_view` → `draft_viewed` → `draft_approved` → `queue_cleared` | Sessions reaching each step, in order |

Also tracked: `autosend_enabled` (`category`), when a rep turns on auto-send for an email type that qualifies.

## Scope

- **In:**
  - 40 realistic drafts across 4 email types: job change, funding, pricing-page visit, event follow-up
  - A draft card that shows the trigger, its source and the agent's confidence
  - Keyboard: **A** approve, **E** edit, **R** reject with a reason
  - A trust meter per email type: "eligible for auto-send" at 90% unedited over at least 20 reviews *(threshold is a guess)*
  - Every event above
- **Out:** real sending, auth, a real AI model, the manager's settings screen, the agent learning from edits, more than one rep.
- **Riskiest assumption:** that "approved without edits" means "safe to auto-send". Reps rushing at 9:55 may approve without reading. The rubber-stamping guardrail is how we'd catch it.

## Changelog

Newest first. Each entry is one commit you can demo.

| Step | What shipped | Events added | Known gaps |
|---|---|---|---|
| Polish | Approve stays visible at the bottom of the window. Only Approve is a filled button. After each decision: "Approved Priya Raman · Undo". Low-confidence drafts warn before approving. Trust cards are more compact and say "4 points short of 90%". | – | – |
| Dashboard | A "Seeded data" switch replaces the All / Live / Seeded filter. Turning it off is remembered in this browser. | – | No "seeded only" view any more |
| 5. Dashboard matches the design | North Star (unedited approval rate), time to first send, approvals per minute, edit rate, the under-3-second guardrail, the new funnel, rate by email type, and rejects by reason. Undone decisions no longer count. 50 seeded sessions now look like real review mornings. | none | Approvals per minute and the guardrail are skewed by fast test runs until live data is cleared |
| Docs | Added jobs to be done to this page | – | – |
| 4. Trust meter | A card for each email type shows the share approved without edits (last week's sample history plus today), against a 90% line. At 90% over 20+ reviews, "Turn on auto-send" appears. Job change qualifies after 2 unedited approvals. | `autosend_enabled`, `autosend_disabled` (`category`, `rate`, `reviewed`) | Auto-send stays on if the rate later drops below 90%. Nothing is actually auto-sent. |
| 3. Edit before approving | **E** edits the subject and email in place; **⌘↵** saves and sends; **Esc** cancels. Shortcuts pause while typing. Empty fields can't be saved. | `draft_approved` now sends `edited: true` only when the text changed | Edits aren't saved after a refresh |
| 2. Decide | **A** approves, **R** + **1–4** rejects with a reason, **Z** undoes. Progress bar and "Queue cleared" message. | `draft_approved`, `draft_rejected`, `decision_undone`, `queue_cleared` | An undone decision still counts on the dashboard |
| 1. Review queue | 40 drafts in 4 email types, grouped in a list. Each card shows the trigger, source and confidence. 7 drafts have a mistake the evidence reveals. | `draft_viewed` | – |
| 0. Design pass | This document | – | – |
