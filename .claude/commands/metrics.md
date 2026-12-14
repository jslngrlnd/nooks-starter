---
description: Wire metrics into the dashboard
disable-model-invocation: true
---
Make sure every metric in docs/design.md is visible on /dashboard. $ARGUMENTS
- Traffic: sessions and page views over time.
- Events by name.
- A funnel from the defined steps, with conversion % between steps.
- Median time-to-intent (session start to the first key action).
- North Star metric as a large number at the top.
Use the existing /api/events store. Generate 50 realistic fake sessions with a seed script, so the dashboard isn't empty during a demo, and label that data as seeded. Commit "metrics: dashboard".
