# Strataforge

**Product requirements and implementation kit · Web puzzle roguelite · Pre-production**

In a 9 × 14 furnace, you have 18 locks per Depth to make enough Heat. A Spark Plug bolted to row 2 adds 150 Heat when that row clears. Take an easy clear at the floor now, or keep the gap open long enough to fire the plug? Between Depths, move the plug, change the materials in your molds and build around the next hazard.

This repository specifies the game. It does not ship a playable client. A document review can uncover contradictions; it cannot establish that players enjoy the trade-off, a quota is fair or a device meets its frame budget.

## What to build first

| Stage | Player decision | Exit |
| --- | --- | --- |
| Depth 1 · Standard | Learn what a socket rewards. Compare the forecast with the result. | Meet quota, collect payout and enter the Foundry. |
| Depth 2 · The Slag Press | Use the rising floor to reach a socket or keep the stack low. | Survive the boss and refit for the final quota. |
| Depth 3 · Standard | Use the build assembled in the first two Foundries. | Show the local result. No payout, shop or Depth 4 transition. |

The slice uses six materials, eight starter molds and five conduits: Spark Plug, Bellows Vent, Slag Crusher, Glassblower and Gravity Well. In the Foundry, buy a conduit, paint a mold with Coal or Glass, or change socket positions. A catalog entry alone never enables a feature.

Runs end on a local result panel. No backend, account, payment, leaderboard or telemetry connection is required to play. Daily challenges, receipt export, casting and melting molds, rerolls, sales, Depths 4–8 and other bosses remain outside the slice.

## Read by decision

| I need to know… | Start here |
| --- | --- |
| Who is this for, and what would disprove the premise? | [Positioning and originality](docs/01-vision-positioning-ip.md) |
| What happens when I drop a piece? | [Core mechanics](docs/02-core-mechanics-loop.md) → [Scoring and Foundry](docs/03-systems-math-economy.md) → [Content](docs/04-content-bible.md) |
| How will a new player understand the result? | [Controls, onboarding and feedback](docs/05-ux-ftue-gamefeel.md) |
| How do we keep forecasts, saves and replay consistent? | [Architecture](docs/06-technical-architecture.md) and [TypeScript contracts](specs/core-types.ts) |
| When should we invest in more content? | [Release and measurement](docs/07-roadmap-telemetry-monetization.md) and [event contract](specs/telemetry-events.json) |
| What was reviewed, and what remains unproven? | [Review record](docs/00-hillclimbing-audit-log.md) and [handover](handover.md) |

## Source of truth

Use the versioned catalogs for [molds](data/molds.json), [materials](data/materials.json), [sockets and conduits](data/conduits.json), [depths and bosses](data/depths.json) and [rotation offsets](data/crk-kick-table.json). The rules describe when those values apply. The [implementation plan](plan.md) defines the order of work, not a second ruleset. If an example, type and catalog disagree, stop at that boundary, resolve the discrepancy and add a regression fixture before continuing.

Start at [Phase 0](plan.md#phase-0). The [contributor guide](CLAUDE.md) covers evidence and change control. The [art briefs](specs/codex-asset-prompts.md) are optional production references, not finished or cleared assets.
