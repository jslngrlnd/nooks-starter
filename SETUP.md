# Tonight: set up once, practice twice

The goal is that tomorrow you start the clock with a deployed starter. Tracking,
the dashboard and the design page already work, so all 60 minutes go to
thinking and building the actual idea.

## 1. Check your tools (5 min)
```bash
node -v        # 20+
git --version
gh auth status # GitHub CLI signed in (brew install gh if missing)
npm i -g vercel && vercel login
claude --version   # Claude Code. Sign in if prompted.
```
Backup agent: open Cursor and confirm you're signed in.

## 2. Create the starter (about 20 min, with Claude Code doing the work)
```bash
mkdir ~/nooks-starter && cd ~/nooks-starter
# copy CLAUDE.md and the .claude/ folder from this kit into this folder
git init && claude
```
Paste the **Starter prompt** below into Claude Code.

## 3. Connect a place to store events (10 min)
- `gh repo create nooks-starter --private --source=. --push`
- `vercel link`, then in the Vercel dashboard go to the project → Storage → add
  **Upstash Redis** (free tier) → connect it to the project.
- `vercel env pull .env.local`, then `vercel --prod`. Open the live URL, click
  around, and check that /dashboard shows your events.

If the database ever fails, the starter falls back to in-memory storage so the
demo still works.

## 4. Practice (twice, timed to 60 min)
Use PRACTICE.md. Start each run from a fresh branch:
`git checkout -b practice-1 main`.

---

## Starter prompt (paste into Claude Code tonight)

```
Read CLAUDE.md. We're building a reusable starter for a live 60-minute build
interview. Don't build a product yet. Build the scaffolding only:

1. Next.js App Router + TypeScript + Tailwind, clean and minimal.
2. lib/track.ts: track(name, props) client helper. It sets an anonymous
   sessionId and the session start time in sessionStorage, sends page_view
   automatically on route change, and posts to /api/events with name, props,
   sessionId, ts and msSinceSessionStart.
3. /api/events: POST stores events, GET returns them. Use Upstash Redis if the
   env vars exist, otherwise an in-memory array (so it never blocks).
4. /dashboard: sessions and page views over time, events by name, a
   configurable funnel (an array of event names in lib/metrics.ts) with step
   conversion %, median time-to-intent (first event marked `intent:true`), and
   a big North Star number slot. Clean, product-quality layout.
5. /design: renders docs/design.md (a placeholder for now).
6. A home page placeholder with one button that fires a tracked intent event.
7. scripts/seed.ts: generates 50 realistic fake sessions, all labeled seeded.
8. Run it, fix anything broken, commit after each step, then deploy with
   vercel --prod and tell me the URL.

Show me a short plan first and wait for my OK.
```

---

## Your original prompt, tightened (for deep mode and portfolio work)

```
Read CLAUDE.md. Act as my design partner with deep research skills, and as a
senior engineer who knows system architecture, frameworks, constraints and
feasibility.

Brief: <one sentence: who, what situation, what outcome>

Work in phases and stop after each one for my input. Don't skip ahead.

Phase 1 — Frame: the user, their motivations, the core problem, and the
assumptions behind it, rated by confidence. Ask me the 3 questions that would
change the solution most.
Phase 2 — Research (/research): quick representative research with sources,
the competitive and comparative landscape, at least 3 personas and 1 target
persona, an ecosystem map (Mermaid), a service blueprint, and a journey map
with pain points marked by severity.
Phase 3 — Opportunities: 4–6 "How might we…" statements scored on impact ×
effort. Recommend one and challenge my pick.
Phase 4 — Measure: a North Star metric, input metrics and guardrails, each
mapped to tracked events (traffic, usage, time-to-intent, clicks, conversion,
funnel).
Phase 5 — Engineering: architecture options, feasibility, risks, workarounds
and the recommended stack. Name what would break first at scale.
Phase 6 — Build (/plan, then /build per step): a real working web app, with
git commits after every step.
Phase 7 — Ship (/metrics, /launch): deployed on Vercel, with /dashboard showing
every metric from Phase 4.

Keep each phase's output short enough to read in 2 minutes, and save
everything in docs/.
```

## Tomorrow's opening move (interview mode)
```
/frame <their prompt, word for word>
```
Then `/plan` → `/build` (repeat) → `/polish` → `/metrics` → `/launch`.
