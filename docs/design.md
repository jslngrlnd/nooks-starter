# Design

> Placeholder. Run `/frame <brief>` to replace this file with the real design pass.

## Problem statement

[User] needs [need] because [insight].

## Target user

- **Primary persona:** role, goal, and what success looks like
- **Supporting:** user type, in one line
- **Supporting:** user type, in one line

## Current journey

| Step | What they do | Pain point | Severity |
| --- | --- | --- | --- |
| 1 | | | |
| 2 | | | |
| 3 | | | |
| 4 | | | |
| 5 | | | |

## Ecosystem

```mermaid
flowchart LR
  rep[Rep] -->|request| agent[Agent]
  agent -->|draft to review| rep
  agent <-->|data| systems[(Systems)]
```

## Opportunity areas

1. How might we …
2. How might we …

**We're picking:** one, and why.

## Success metrics

| Metric | Event | How it's calculated |
| --- | --- | --- |
| North Star | | |
| Time to intent | first event with `intent: true` | Median time from session start |
| Funnel | `FUNNEL` in `lib/metrics.ts` | Sessions reaching each step, in order |

## Scope

- **In:**
- **Out:**
- **Riskiest assumption:**
