# 03 · Heat, Scrap and difficulty

**The design is specified; the difficulty is not proven.** These values are trial settings for a three-Depth run. The full eight-Depth idea is outside this ruleset. Do not extrapolate late-game feasibility from a single large clear.

## E1 · Exact Heat

For each nonempty [resolution step](02-core-mechanics-loop.md), count only the full rows in **that step**. Let n be the number of such rows and s be 0 for the initial clear or 1 for the follow-up.

| Term | Contribution |
| --- | --- |
| Base | Sum the base Heat of all 9n cells. Iron 25, Coal 35, Glass 40, Gold 20, Acid 30, Slag 0. |
| Coal | 40 per eligible directed ignition. Bellows Vent doubles only this term **for its own clearing row**. |
| Acid | 50 per distinct successful dissolution of an occupied, eligible collateral cell. Glass removes cells for no bonus. |
| Spark Plug | Add 150 if its socket row clears. |
| Slag Crusher | Add 90 per Slag in its own clearing row, not elsewhere on the board or in a different step. |

Call the sum **raw**. Multiply the entire step, including flat bonuses, by the following **fractions**, then floor once. Multipliers are unique per step, not awarded once per line. No score for a step with no full rows.

- **Lines:** `(n+1)/2`, so 1, 2, 3 and 4 lines pay ×1, ×1.5, ×2 and ×2.5.
- **Cascade:** `(4+3s)/4`.
- **Glassblower:** `8/5` if its own row clears with at least two Glass; otherwise 1.
- **Gravity Well:** 2 when installed and s = 1, irrespective of height; otherwise 1.

Use integer products, with `G` the Glassblower condition and `W` the Well condition:

```text
numerator = raw * (n+1) * (4+3*s) * (G ? 8 : 5) * (W ? 2 : 1)
stepHeat  = floor(numerator / 40)
stepTotal = sum(stepHeat)
dropHeat  = stepTotal + (slice-2 && depth == 3 && priorDepthHeat > 0 && stepTotal > 0 ? 1100 : 0)
dropScrap = min(6, number of Gold cells in full rows across both steps)
```

Add dropHeat to this Depth's Heat and dropScrap to the run wallet exactly once. Never multiply Scrap. Allocate the six-Scrap cap in step order. Four Gold cleared initially and three on the follow-up report +4 then +2, for +6 in total. Include every Gold cell in base Heat even after its Scrap cap. Do not round individual factors or carry a fractional remainder to a later step. A conservative safety bound for this catalog: ≤126 full-row cells, ≤200 Heat each before Spark, one +150 Spark, n ≤14. The largest possible integer numerator is bounded by (126×200+150)×15×7×8×2 = 42,588,000. Recheck the bound when introducing new effects.

## E2 · Worked checks

These are arithmetic and grid fixtures, not claims about a winning seed. Coordinates are in the **post-lock, pre-removal** snapshot. Unless stated, no other cells, triggers or bonuses apply.

**First spark.** Row 1 has Iron except a gap at column 5. Row 2 has Coal at 2 and 8, Glass at 5 and Iron elsewhere. L2 holds Spark. Two Coal hit four neighbors; Glass sees no cell above. Heat = `6×25 + 2×35 + 40 + 4×40 + 150 = 570`. Eight Iron remain and there is no follow-up.

**A real follow-up.** Use the same row 1 gap, a full row 2 of Iron and a single Iron at (5,3). L2 Spark, R4 Well. Step 0 = `9×25 + 150 = 375`. Compaction fills row 1 with Iron. Step 1 = `floor(225×7/4×2) = 787`. Total **1,162**, no Scrap, empty board. Remove Well and the result is `375 + 393 = 768`. The second clear is not at row 2.

**Two sockets, one step.** Rows 2 and 4 clear together. Row 2 is all Iron, row 4 has two Glass and seven Iron. With L2 Spark and R4 Glassblower, raw = 225 + 255 + 150 = 630. Both rows receive the step multiplier: floor(630 × 3/2 × 8/5) = **1,512**, not a multiplier on row 4 alone.

## E3 · Trial curve

| Depth | Quota | Gravity per row | Encounter | Base Scrap on success |
| --- | ---: | ---: | --- | ---: |
| 1 | 1,200 | 1,200 ms | Standard | 6 |
| 2 | 2,800 | 1,100 ms | Slag Press | 10 |
| 3 | 5,500 | 1,000 ms | Standard, ends the slice | None |

Budget is **18 locks per Depth**, never 18 draws. At full budget the mean required per lock is 66⅔, 155 5/9 and 305 5/9 Heat respectively, **including zero-clear locks**. These are not required per-turn scores. No timer bonus, boss quota growth, endless extension or forced purchase.

## E4 · Settlement

On a Depth 1 or 2 win only, let S be the wallet **after** this lock's Gold and **before** payout, H final Depth Heat, T its quota, k locks taken and B the base reward.

```text
efficiency = 2 * (18-k)
overburn   = min(4, floor(4 * (H-T) / T))
reserve    = 3 if Vent still available else 0
interest   = min(5, floor(S / 5))
wallet     = S + B + efficiency + overburn + reserve + interest
```

Synthetic settlement check, not a seed trace: Depth 2 ends at 4,025 Heat against 2,800 on lock 14, unused Vent, wallet 12 before the last lock and 2 Gold earned. S = 14, payout = `10 + 8 + 1 + 3 + 2 = 24`, new wallet **38**. Summary dismissal, refresh and reloading cannot repeat settlement. A loss grants no payout. At a Depth 1 quota of 1,200, test overburn on Heat 1,499 / 1,500 / 2,400 / 3,600: +0 / +1 / +4 / +4. Pre-payout wallets of 4 / 5 / 24 / 25 / 30 pay interest +0 / +1 / +4 / +5 / +5. Never earn interest on the payout itself.

## E5 · Foundry decisions

After settlement, list **every unowned** Conduit in this order: Bellows Vent (7), Slag Crusher (7), Glassblower (8), Gravity Well (10). Then list one Coal vial (4) and one Glass vial (4). Purchased offers are spent until the next visit. No hidden stock, randomness, selling, rerolls, casting or melting. The listed amounts are base prices. In slice-2, add 6 Scrap per fitted paid conduit on the first visit or 4 per fitted paid conduit on the second. Only classic slice-1 can saturate the build on the following opening. The [five-lock witness](../specs/verification-fixtures.md) earns 35 Scrap; all four nonstarter Conduits cost 32 combined in classic, or 68 on the first visit in slice-2. The following spending example uses classic prices. Buying them leaves 3, short of a vial. Check whether players prefer paint, a particular socket effect or simply buying everything. Spark is granted free and not offered.

- **Buy and bolt:** choose a vacant physical socket. Each of the five Conduits is unique and fits any of the six mounts. Charge and install together. There is no unmounted inventory.
- **Rebolt:** select an occupied source and a different destination. Move to empty or swap with occupied, free of charge. No rebolting during a Depth.
- **Paint:** a vial repaints one or two distinct zero-based original cell indices on **one** starter template. Every selected cell must change; preview the material being overwritten. Commit the whole selection or none. Changes persist for all subsequent draws this run. The next vial may repaint the same cell.
- **Advance:** always enabled, even with zero funds, no buys or no viable paint targets. Discard unused offers and start the next Depth per M1. Each later Foundry replenishes both vials, not purchased Conduits.

Recheck the phase, visit, offer, cost, funds and targets at commit. Canceled, stale, duplicated purchase or invalid selections spend nothing and mutate no state. A legal skip is a softlock safeguard, not evidence the next quota is beatable. At a first visit with 8 Scrap, try a Coal vial on Wedge indices [0,1]. Index 1 is already Coal, so reject the whole action and keep 8. Buy [0,2] instead: all three cells become Coal and 4 Scrap remains. A Glass vial on index 2 now leaves Coal/Coal/Glass and 0 Scrap. Advancing is still legal.

## E6 · Balance evidence required before release

Freeze the content version, seed set and bot policies **before** comparison. A batch is two complete attempts per Free seed 0–99, one per policy (200 runs including defeats). Start fresh each time. Both bots use only information available on the board and the single next preview.

1. Enumerate 0–3 clockwise turns followed by a signed horizontal displacement from −8 through +8, then Hard Drop. One command per active tick, one move per column. Reject paths with any failed command. No waiting, Hold, Soft Drop or Vent in these **limited** policies. Straight Hard Drop is always a candidate.
2. **Greedy** ranks the immediate result. **Planner** projects the best additional placement of the previewed piece under the same rules if play continues, then executes only the first placement and replans. For both, rank lexicographically: Depth cleared > still playing > defeat, then higher total Heat gained in this search, fewer holes (empty cells with any occupied cell above in that column), lower highest occupied row (empty = 0), fewer commands. Resolve exact ties by first path in the enumeration. A search never crosses a Depth. A permitted path has at most 12 commands per placement (three turns, eight moves, one Drop). Log skipped candidates, not just winners: a blocked initial turn must be rejected, not counted as an accepted wait. End a projected second placement after Press and before the unpreviewed spawn; treat a nonterminal board there as still playing. Live commits always perform normal spawn checks.
3. Both leave Spark at L2. In order buy any affordable unowned item in this list: Gravity Well → R12, Bellows → R4, Slag Crusher → L6, Glassblower → R8. Then, if affordable, use one Coal vial on the first two non-Coal indices of the first template in catalog order with at least two such cells. Skip all other offers and advance.

Run the verification plan with legal inputs, including both Press events when reached, carrying purchases and paint between Depths. Report attempts, entrants and clears separately for each Depth, Heat and locks at exit, cause of defeat, wallet and equipment. Do not count a player who never reached Depth 3 as a Depth 3 entrant. Flag a **single-lock clear** if a single drop generates at least that Depth’s entire quota. Report its share among wins at each Depth, not among all starts. If more than half of at least 20 held-out wins at a Depth qualify, inspect setup cost and replay variety before increasing quotas; below 20 report insufficient evidence.

Use Free seeds 0–99 for training only. For frozen candidate j (starting at 0), reserve exactly 100 unseen seeds from `1,000,000 + 100j` through `1,000,099 + 100j`, inclusive. That is 1,000,000–1,000,099 first, then 1,000,100–1,000,199. Run both policies on all 100 (200 fresh attempts). Never use the held-out block to choose a parameter. Archive the seed ranges and results; never pool candidates or recycle a block.

**Block release** unless that complete held-out batch on unchanged release rules yields at least one legal, replayable full-run victory and at least one legal, replayable defeat. Archive both action streams and verify the terminal states on replay. Neither the A2 witness, scripted grids, training wins nor diagnostic variants count. If either outcome is missing, inspect the failure on training seeds, retune **one** parameter at a time, freeze a new candidate and use the next block. A bot win establishes existence, not player comprehension or fair difficulty. Recheck with new players before accepting the curve.

**Gravity Well sensitivity.** For each seed and policy repeat the held-out batch with a diagnostic-only intervention: debit and mount Well as usual but force its factor to 1. Replan downstream choices. Pair by seed and policy, recording wins lost, wins gained, and Depth 3 reach in both arms. This isolates the rule change under adaptation, not a legal player replay. If disabling Well removes every victory in an otherwise winning batch, block expansion until a viable alternative build is demonstrated.
