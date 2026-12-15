# Strataforge

**Playable prototype · Browser puzzle roguelite · Three Depths**

In a 9 × 14 furnace, you have 18 locks per Depth to make enough Heat. A Spark Plug bolted to row 2 adds 150 Heat when that row clears. Take an easy clear at the floor now, or keep the gap open long enough to fire the plug? Between Depths, move the plug, change the materials in your molds and build around the next hazard.

## Play locally

If you already have **Strataforge.html**, download it and open it in desktop Chrome or Chromium. No server or install is needed for that file. Browser settings may limit local saves. To build from source, use Node 24 and npm:

```sh
npm ci --ignore-scripts
npm run dev
```

Open the local address printed by Vite. Choose **Try a clear**, then **Drop** to see the 570 Heat breakdown. **Start run** begins a fresh game. Leave the seed blank for a random run or enter `17190` to reproduce the [worked route](specs/verification-fixtures.md). On that seed, try Left three times, Drop twice, Right three times, Drop, Right twice, Drop, then rotate clockwise twice, Left twice and Drop. The first Foundry should open with 35 Scrap after Continue.

Use the on-screen buttons or **←/→** to move, **Z/X** to rotate, **↓** for a soft drop and **Space** to lock. **C** holds, **V** vents, **I** inspects and **Esc** pauses. Resume explicitly after losing focus. A run saves locally when storage is available. Starting another run replaces that save.

## Fresh runs · slice-2

- **Foundry:** each paid conduit already fitted adds 6 Scrap to the next one's base price on the first visit, or 4 on the second. Spark is free, rebolting changes no prices, and paint stays at 4. With 35 Scrap you can buy Well for 10, then Bellows for 13. That leaves 12, not enough for a third fitting.
- **Finale Rhythm:** get Heat on one drop in Depth 3. Each later scoring drop in that Depth earns an extra 1,100 after multipliers. Blank drops do not break Rhythm; two steps on one placement pay it once. The quota stays 5,500.
- Existing saves and replays retain classic `slice-1` rules, including same-seed retry. A new game uses `slice-2`. Compare scores only within a version. See the [frozen benchmark and limits](docs/balance-C050.md).

## Build and verify

```sh
npm test
npm run package:offline
npx playwright install chromium
npm run test:browser
```

`npm run build` type-checks and writes the web client to `dist/`. Serve that build with `npm run preview`. `npm run package:offline` also writes **dist/Strataforge.html**, a standalone copy of the production client with dependency notices. Keep the web files together if distributing the regular build. The generated files are not source-controlled.

See [build verification](docs/build-verification.md) for observed results and open gates. This version tests the gameplay loop. Final art, validation with new players, balance across unseen seeds and performance on real phones remain open.

## In the prototype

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

Use [build verification](docs/build-verification.md) to distinguish executed checks from planned gates. The [contributor guide](CLAUDE.md) covers evidence and change control. The [art briefs](specs/codex-asset-prompts.md) are optional production references, not finished or cleared assets.
