# 00 · Strataforge PRD review

**Decision: start Phase 0. Do not approve a game release on these scores.** The three-Depth specification gives an implementer enough information to reproduce a complete run. Its biggest open question is whether the Foundry creates meaningful choices when one strong opening can buy every available Conduit.

## What the score means

Each dimension must independently reach 9/10. A 9 means the requirements are consistent, specific enough to implement and paired with a check that can fail. A score below 9 signals a material ambiguity or missing check. No average can compensate for a failing dimension. The original document’s self-reported grades were not used as evidence.

| Dimension | Readiness / 10 | What still needs proof |
| --- | ---: | --- |
| [Product, positioning and IP](01-vision-positioning-ip.md) | 9.3 | Do players choose a different height because of a socket? Review the name and asset rights before distribution. |
| [Mechanics](02-core-mechanics-loop.md), [UX and accessibility](05-ux-ftue-gamefeel.md) | 9.2 | Can new players reproduce a clear without coaching, recover from an interruption and understand a loss on either input path? |
| [Balance and economy](03-systems-math-economy.md), [content](04-content-bible.md) | 9.2 | Can different builds win on unseen seeds, without relying on Gravity Well? |
| [Technical design, determinism and performance](06-technical-architecture.md) | 9.0 | Do replay hashes agree across runtimes? Do physical devices meet the loading and frame budgets? |
| [Delivery](../plan.md) and [verification](../specs/verification-fixtures.md) | 9.2 | Can a clean build reproduce the fixtures and recover from an incompatible save or a rollback? |
| [Telemetry, privacy and market gates](07-roadmap-telemetry-monetization.md) | 9.0 | Can the optional collector honor withdrawal, and will the pilot produce an eligible cohort? |

## What changed and why

The old plan described the Slag Press as the finale while its data put it at Depth 2. It also asked the developer to validate eight Depths before testing the first three. The slice now ends at a standard Depth 3, after two Foundries and one boss. A fixed practice board replaces the promised score from a random opening. Optional measurement uses actual starts and Depth entries, not button clicks or an assumption that a session identifies a person.

The review used GPT-6.3 Astra at high effort, with a different agent judging each author’s work. Six workstreams each tested 17 bounded edits in sequence. For each comparison the judge applied a proposed change to the current best version in that workstream, checked it against a specific example or failure case, and kept it only if it improved the specification without breaking another rule. A tie kept the existing text.

| Workstream | Accepted | Rejected |
| --- | ---: | ---: |
| Core rules and scoring | 16 | 1 |
| Product and player experience | 16 | 1 |
| Launch plan and handoff | 14 | 3 |
| Content and catalogs | 13 | 4 |
| Technical contracts | 17 | 0 |
| Verification fixtures | 15 | 2 |
| **Total** | **91** | **11** |

All **102** variants were constructed and judged. None was invalid. These were targeted comparisons, not 102 rewrites of the whole PRD or 102 game simulations. The initial redraft and subsequent cross-document fixes are outside this count. See the [full round ledger](revision-ledger.json).

## The strongest counterexample to easy balance claims

The [worked run, A1–A3](../specs/verification-fixtures.md), uses Free seed **17190**. An independent arithmetic replay reproduced the resting rows, rewards and totals below.

| Depth | Locks | Heat | Scrap at exit, before any shopping |
| --- | ---: | ---: | ---: |
| 1 | 5 | 1,447 | 35 |
| 2 | 13 | 4,850 | 52 |
| 3 | 8 | 6,163 | 49 |

At simulation tick 81 the run totals **12,460 Heat** and ends with **49 Scrap**. Two findings matter more than that total:

- Depth 1 pays 35 Scrap. Buying all four nonstarter Conduits costs 32, leaving 3. A player with this opening may have little reason to compare options beyond deciding whether to save for paint.
- **One lock accounts for all 6,163 Heat in Depth 3.** The initial clear earns 625 and the follow-up earns 5,538. Removing Gravity Well from that position as a diagnostic reduces the lock to 3,394, short of the 5,500 quota by 2,106. This is a controlled calculation, not another legal shopping path.

No game engine, physical-device benchmark or player study was used to establish these scores. A single mathematical witness cannot establish fair difficulty, replay value or demand. Start with the [clean-build and catalog checks](../plan.md#phase-0), then reproduce the witness in the actual resolver. Require the separate held-out balance study and uncoached player tests before deciding whether to expand.
