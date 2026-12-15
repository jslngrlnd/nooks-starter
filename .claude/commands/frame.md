---
description: Fast design pass (8–10 min) before building — interview mode
disable-model-invocation: true
---
We're starting a new build. The brief is: $ARGUMENTS

Run a fast design pass. Work through these steps one at a time, and stop for my input where marked.

1. **Clarify (stop):** Restate the brief in one sentence. Ask me up to 3 sharp questions about the user, the context, and what "done" looks like. Wait for my answers.
2. **Landscape (2 min):** List 3–4 competitors or comparable products (direct and adjacent), and one pattern worth borrowing or avoiding from each. Use what you know. Label anything you're unsure of.
3. **Users:** One primary persona (role, goal, a day in their work, what frustrates them, what success looks like) and 2 supporting user types in one line each.
4. **Jobs to be done:** A table: who | when… | I want to… | so I can… | where the build answers it. Cover the primary persona's main job, plus one emotional and one social job, and one job for a supporting user. Each row has to point at a feature or a tracked event, or it's out of scope.
5. **Journey:** Their current journey in 5–7 steps, as a table: step | what they do | pain point | severity (H/M/L).
6. **Ecosystem:** A Mermaid flowchart showing the actors, the systems, and the agent, and what moves between them (data, approvals, handoffs).
7. **Opportunities (stop):** 2–3 opportunity areas written as "How might we…". Recommend one, with your reasoning, and wait for my pick.
8. **Measure:** A North Star metric plus 3–4 input metrics. For each one, give the exact event name(s) we'll track and how it's calculated. Include time-to-intent (session start to the first key action) and a funnel.
9. **Scope:** In / out for a 40-minute build. Name the riskiest assumption.

Write everything to `docs/design.md`, then make a simple `/design` page that renders it, so the thinking is visible inside the app. Commit with the message "design: framing". Keep the whole output short enough to read in 2 minutes.
