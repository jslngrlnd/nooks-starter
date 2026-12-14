---
description: Deep design pass — full research and service design (practice/portfolio mode)
disable-model-invocation: true
---
Deep design pass for: $ARGUMENTS

Act as a design partner with research depth. Use web search where it's available and cite sources. Stop after each section for my reactions.

1. **Problem framing:** the user, their motivations, the core problem, and the evidence behind it. List assumptions and rate each by confidence.
2. **Quick representative research:** what's publicly known (reviews, forums, analyst notes, job posts). Summarize as 5–8 insights, each with its source.
3. **Competitive and comparative landscape:** a table of 6–8 products: who it's for, core job, interaction model, where the human–AI split sits, strengths, gaps. Include adjacent analogies from other domains.
4. **Personas:** at least 3 representative personas, then pick ONE target persona and explain why.
5. **Ecosystem map:** a Mermaid diagram of actors, systems, agents, data, and value exchanges.
6. **Service blueprint:** a table with these rows: customer actions | frontstage (UI) | backstage (agents and people) | support systems | evidence. Mark failure points.
7. **Journey map:** the target persona's end-to-end journey with emotions, pain points (severity), and moments that matter.
8. **Opportunity areas:** 4–6 "How might we…" statements, scored on impact × effort, with a recommendation.
9. **Success measures:** a North Star metric, input metrics, guardrail metrics, and the event schema that captures them.
10. **Engineering considerations:** architecture options, feasibility, constraints (latency, non-deterministic output, cost, auth, data), workarounds, and a recommended stack.

Write each section into `docs/` as its own markdown file and link them all from `docs/README.md`. Commit after each section.
