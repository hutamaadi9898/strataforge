# Acceptance fixtures · browser slice

These are expected results for a future implementation, not reported passes. Translate each ID to an automated test except where an observed device or participant is required. Save the build, rules version, content hash, seed or injected state, commands, expected vs observed values and the first differing tick or resolution step. A mismatch blocks the affected release gate; never rewrite an expected value just to match the build.

Read [the core rules](../docs/02-core-mechanics-loop.md), [scoring](../docs/03-systems-math-economy.md) and [the replay contract](../docs/06-technical-architecture.md) first. Columns run left to right, rows from the floor up; both are 1-based. Kernel tests inject the board **after lock, before detection** to isolate one rule. They are not claims that every board is reachable. Unlisted squares are empty; only named Conduits are installed. I = Iron, C = Coal, G = Glass, $ = Gold, A = Acid, S = Slag, dot = empty. No effects from secondary removals.

## A. A playable witness

**A1 · Five locks.** Start Depth 1 on an empty board with the default rack and materials, Spark Plug at L2, zero Scrap, Vent unused. For the isolated test feed the first five molds in the order below. For integration use normal Free seed **17190**, never override the live bag. Each letter is one accepted command on a separate consecutive active tick from 1: L/R move, W rotates clockwise, ! hard drops. No hold. Origins are the lower-left corner of the normalized bounding box at rest.

| Lock | Mold | Commands | Origin | CW turns | Heat gained |
| ---: | --- | --- | --- | ---: | ---: |
| 1 | wedge_3 | LLL! | (1,1) | 0 | 0 |
| 2 | bar_3 | ! | (4,1) | 0 | 0 |
| 3 | bracket_4 | RRR! | (7,1) | 0 | 0 |
| 4 | beam_4 | RR! | (5,2) | 0 | 0 |
| 5 | anvil_4 | WWLL! | (2,1) | 2 | 1447 |

On lock 5, rows 1 and 2 clear together. Base = 11×25 + 4×35 + 3×40 = 535; seven ignitions = 280. Spark adds 150. Floor (965 × 3/2) once to get **1,447 Heat**, no cascade and no remaining cells. The payout is **35 Scrap**: 6 base, 26 unused-drop, 0 overburn, 3 unused-Vent, 0 interest. This is a favorable opening, not an estimate of typical difficulty.

**A2 · Play all three Depths.** Continue A1 using the actual seed, not the isolated queue. Use the same one-command-per-tick cadence. At a Foundry issue transactions in the stated order at the last completed tick. For each column in the table below move one cell per tick from spawn to that **leftmost column**, then hard drop on the next tick. No rotations after A1, no Hold, Vent or other inputs. Rows are the expected resting anchors *before* resolution.

1. At tick 17 buy Gravity Well into R4, paint `wedge_3` indices [0,2] with the Coal vial and advance. Keep Spark at L2. Wallet: 21.
2. Complete Depth 2 as below. The Press acts twice. Gold on locks 5 and 13 takes the wallet to 23. Settlement adds 10 base + 10 efficiency + 2 overburn + 3 reserve + 4 interest = 29.
3. At tick 58 spend 4 of 52 Scrap to paint `bar_3` indices [0,2] with the new Coal vial, then advance. Do not move or buy another Conduit.

| Depth | Columns in order | Resting rows | Nonzero Heat by lock (initial + follow-up) |
| --- | --- | --- | --- |
| 2 | 6,1,4,7,3,7,4,1,2,5,1,7,7 | 1,1,1,2,2,1,2,2,3,3,4,3,5 | #5: 620+1522; #8: 655; #13: 505+1548 |
| 3 | 1,5,3,2,7,7,4,1 | 1,1,3,4,3,5,5,5 | #8: 625+5538 |

Expected Depth totals **1,447 / 4,850 / 6,163**. At active tick **81**, expect victory, **12,460** run Heat and **49** Scrap including the last Gold. The last lock scores the whole third Depth. Treat that as a balance risk: watch whether players discover alternatives to setting up a two-row follow-up with Gravity Well. The walk was derived with a small placement search and cross-checked arithmetically, not executed in a game. Before the playable gate, reproduce the entire sequence with the shipped resolver in both Node and browser. Archive the accepted stream, state hashes and reports. One solved seed cannot replace the [balance study](../docs/03-systems-math-economy.md).

**A3 · Control for the burst.** Clone the D3 state immediately before lock 8 in A2. In this kernel-only control clear R4, leaving every other field untouched. Expect 625 + floor((545 + 360 + 150) × 3/2 × 7/4) = **3,394**. The player would still need 2,106 Heat. Never treat this edited state as a legal sale or a second winning replay.

## B. Resolution kernels

**B1 · One follow-up.** With L2 Spark, inject rows 1–3 as `IIIIIII..`, `IIIIIIIII`, `.......II`. Step 0 clears row 2 for 375; compaction makes one full floor row. Step 1 clears that row for floor(225 × 7/4) = 393. Total **768**, empty board. No step 2. Change only (9,2) to Glass. It shatters (9,3); the ninth column empties. Expect **390** at step 0, no follow-up and eight surviving Iron on row 1.

**B2 · Competing targets.** Rows 1–3 = `IIIIGIIII`, `....S....`, `IIIIAIIII`. Rows 1 and 3 clear together. Only Acid removes (5,2); count its +50 once. Base 470, two-line factor 3/2, total **780**, board empty. Repeat with Iron at (5,2). It resists Acid but not Glass; expect one shatter, no dissolution, no +50 and **705** Heat.

**B3 · Directed edges.** R2 = `CCSIIIIII`, Bellows at L2. Col 1 ignites col 2; col 2 ignites col 1 but not Slag. No wrap. Base 220 + 2×40×2 = **380**.

**B3b · Two rails, one step.** R2 = `SIIIIIIII`, R4 = `GGISIIIII`. Mount Crusher at L2 and Glassblower at R4. Only one Slag earns 90. Both rows receive the Glassblower factor: (200 + 230 + 90) × 3/2 × 8/5 = **1,248** Heat.

**B4 · Gold limit.** R1 = `$$$$$$$$$`. Expect 180 Heat, 6 Scrap, empty board. No payout in a kernel test. Repeat with R1–3 = `$$$IIII..`, `$$$$IIIII`, `.......$I`. Each step clears four Gold, giving 4 then 2 Scrap, never 8 total; Heat = 205 + 358 = **563**.

## C. Finite-state boundaries

**C1 · Slag Press.** At Depth 2 after a non-winning sixth lock with room overhead, row 1 becomes `S.SSSSS.S`. Every surviving cell shifts up exactly one row and keeps its column. The push does not award Heat.

**C2 · Last chance.** Inject a 225-Heat clear on the 18th lock of Depth 3. In classic slice-1, from 5,275 Heat it wins; from 5,274 it loses. Under slice-2 the flat 1,100 Rhythm bonus shifts those thresholds to 4,175 and 4,174 respectively. Neither branch spawns a piece or offers another shop.

**C2b · Emergency Vent.** Inject a legal airborne active piece above a stack occupying just rows 1, 3 and 5, with a charge. Vent removes rows 5 and 3, not 5 and 4. Row 1 remains. Repeat: no further removal. Compare with an idle tick: only the first Vent changes the stack and charge; neither awards Heat, Scrap or spends a lock.

**C3 · Foundry.** From A1 buy Bellows for 7 into an empty socket. Scrap becomes 28; swapping with Spark leaves it 28. Repeating the purchase must not charge, duplicate or lose a Conduit. Enter Depth 2 and inspect both sockets. Before advancing, on a separate copy try painting `wedge_3` indices [0,1] with the Coal vial. Index 1 is already Coal, so both edits fail and 28 Scrap remain. Retry with [0,2]: one vial spent, 24 Scrap, all three cells Coal. The next visit must restock that vial.

**C4 · Hold.** From a fresh seed 42 run, hold the first Wedge. The Short Rod appears in spawn orientation; Wedge is stored. A second hold before lock changes neither piece nor queue. Only a committed lock re-enables Hold. Lock the Rod. With Iron Bracket now active, hold again: swap in the Wedge, store the Bracket, and leave the Basin at the head of the queue. Neither swap advances the lock count.

**C5 · Timing.** Start a grounded piece with zero elapsed lock time. With no commands or pause, tick 499 is still active and tick 500 locks exactly once. In a second run pause at 499, wait ten real seconds and resume. No catch-up lock during the pause; the next active tick locks once. In separate grounded cases at 499 ms on a flat floor, make a valid one-column move. With 11 resets used, end the tick at 12 used and 1 ms grounded. With 12 already used, move then lock on this tick. A blocked wall move at 11 used also locks.

## D. Reproducibility and consent

**D1 · Shuffle oracle.** The arrays index the original order of [molds.json](../data/molds.json) from zero; draw from the front. The state after shuffle is the generator's internal unsigned word, not its last output.

| Free seed | Initial bag word | First bag | Word after seven draws of the RNG |
| ---: | ---: | --- | ---: |
| 42 | 752044383 | 0,1,5,7,2,4,6,3 | 688103186 |
| 17190 | 1679605689 | 0,1,5,2,4,7,6,3 | 1615664492 |

Seed 42, second bag only: after the first bag empties, peeking ahead must leave word 688103186 unchanged. The next actual draw shuffles to **1,4,6,3,0,5,7,2** and leaves word **624161989**. Start from catalog order again, not the last permutation.

**D2 · Purity.** Compare A1 with and without 100 extra forecast calls before each lock. Compare full authoritative state before and after querying, including RNG, queue, elapsed counters and log. Each preview must equal the next committed hard drop's projected fields, and both runs must reach the same Foundry state. Also compare forecast and commit immediately before A2’s Depth 2 locks 6 and 12, including the actual gap columns, and before lock 13, where lock-earned Scrap is 1 and payout is 29.

**D3 · Replay.** Replay A1 under the same rules and content with different presentation frame schedules. Require identical simulation checkpoints at each lock and Foundry entry. Browser animation duration and audio are not simulation inputs. Extend to A2. The log has 81 play commands plus 5 shop transactions: indices 18–20 (one-based) at tick 17 and 62–63 at tick 58 are Foundry actions. Reload after the first paint, then continue. Expect exactly the same final state and 86 accepted commands, not a second D1 payout.

**D4 · Consent.** In a clean browser inspect network requests through a played run, Foundry and result. With measurement disabled, no gameplay analytics leave the browser. A broken or blocked collector must never block a drop, a result or a retry.

**D5 · Recovery drill.** Start from a good A1 Foundry save. In separate copies change just the catalog hash, add one Scrap without updating the state hash, or duplicate a command sequence number. Reject each without overwriting the last known valid save. With storage denied entirely, require a clear warning and playable in-memory retry.

## E. Checks outside the engine

**E1 · First contact.** Complete [the lesson](../docs/05-ux-ftue-gamefeel.md) muted and in reduced motion. Require 570 Heat, visible 150 Plug contribution and no scored-run events. Start a normal run. Repeat via Skip with the same seed. Both starts have identical board, bag, counters and wallet. No lesson input carries over. On touch, press Drop, slide off it, release, then fire a pointer-cancel during a second press. Both attempts must leave the lock count unchanged. A fresh valid tap adds exactly one lock even if the browser also emits a click.

**E2 · Gate calculator.** Feed synthetic, integrity-clean eligible sessions to the [decision rule](../docs/07-roadmap-telemetry-monetization.md), never to production. With 500 valid sessions, median 480 active seconds, 200 replays and 150 first-run Depth 2 entries, the engagement thresholds all pass. A sample of 499 does not authorize expansion, regardless of its rates. This fixture checks arithmetic, not demand or the other release gates. Set positions 250 and 251 to 479 and 480 seconds respectively (others sorted, same rates). Expect **TUNE**, since 479.5 is below 480. Raise only position 251 to 481: median 480, **GO**.
