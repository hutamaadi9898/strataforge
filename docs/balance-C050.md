# Foundry choices and Finale Rhythm · C050

Candidate rules `slice-2`. This comparison accepts a candidate for independent review, **not** public release or a 9/10 rating. The question was whether a build can reward continued scoring without making the old teaching route impossible or letting every player buy every conduit. The three quotas, pieces, per-step formula, Press and 18-lock limit were held fixed.

## Frozen comparison

Reproduce the [recorded block and trial ledger](balance-C050.json) with Node 24 from the repository root:

```sh
node scripts/check-e6.mjs
node scripts/check-e6.mjs --well-off
npx vitest run tests/economy.property.test.ts tests/replay.property.test.ts
```

Each invocation repeats an already observed batch, not new evidence. The second process changes only the Well multiplier in memory. It still pays for the Well and replans, so those are not legal player replays. Both runners verify every reconstructed terminal hash, then compare the ordered seed/policy/hash fingerprint. In the cache, positive second-placement Heat ranks above zero under any nonnegative bonus. For a fixed first placement and eligibility, adding the same bonus to all positive second placements preserves their order. Eligibility is tested on each placement before threshold comparison. The live action uses the unprojected state and the ordinary spawn check.

Training used [E6](03-systems-math-economy.md#e6--balance-evidence-required-before-release) seeds 0–99, both limited policies and their paired diagnostics. Each candidate changed one parameter relative to the last accepted candidate. The starting values were surcharge 0 per fitted paid conduit, cap 4 counted conduits, second-visit discount 0 per conduit and Rhythm 0. C015 and C048 had identical actions, Heat, locks and equipment to an earlier treatment: 52 comparisons, **50 distinct**, not 50 fresh playtesters or 50 independent human reviews. The exploratory D2 bonus branch after C052 is excluded: the worked route has 2,797 of 2,800 Heat after lock eight, so even +3 would move its transition. The frozen C050 choice uses +6 on visit one, +4 on visit two and +1,100 on later scoring drops in D3 only.

Engineering utility, not a product score: 20 points for shop affordability and scarcity, 20 for lower finale burst share, 10 for lower D2 burst share, 10 for Greedy successes, 20 for performance and retained wins with Well disabled, 8 for overall wins, 5 for pacing, 4 for final build variety and 3 for skill separation. Accept only gains above 0.1, with guards against trivialization, reduced gross completion, inaccessible prices, early or disproportionate bursts, and a bonus above 20% of quota. This is a subjective utility on a small frozen policy set; a slight score difference is not statistical significance.

| Training arm | Victories / 200 | Greedy / Planner | D3 quota-sized drops among wins | Well disabled | All four fitted at D3 entry | Builds |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Prior economics | 46 | 1 / 45 | 30 / 46 | 9 | 104 / 104 | 2 |
| +6 at both shops, no Rhythm | 49 | 1 / 48 | 29 / 49 | 12 | 1 / 106 | 6 |
| C050 | 68 | 4 / 64 | 30 / 68 | 55 | 25 / 106 | 7 |

On the same training inputs a D3 policy ranking single rows over large bursts won 66/106, not more than the normal 68/106. Nineteen of those 66 wins used only single clears, versus three of 68 normal wins. Across normal wins Rhythm averaged 24.3% of D3 Heat; one exceeded 65%. The strongest alternate result with Well skipped and the budget spent elsewhere was 56/94 D3 entrants, versus 43/87 with all purchases skipped. These are comparisons between specific bots, not a proof that no dominant strategy exists.

## Held-out block j=1 · 1,000,100 through 1,000,199 inclusive

The previous project experiment consumed block 0. This block was reserved after selection, with no parameter chosen from its results. Each row below is a separate cohort, never pooled. A burst means a single scoring lock paid the quota, not that the run took just one placement.

| Arm | D1 clears / entrants | D2 clears / entrants | D3 clears / entrants | Bursts at D1 / D2 / D3 | Greedy / Planner wins |
| --- | ---: | ---: | ---: | ---: | ---: |
| Normal | 152 / 200 | 112 / 152 | 72 / 112 | 102 / 78 / 32 | 7 / 65 |
| Well paid, factor off | 152 / 200 | 93 / 152 | 48 / 93 | 102 / 33 / 3 | 4 / 44 |

The paired intervention lost 27 wins and gained three. Of 112 normal finalists, 37 had all four paid conduits; there were seven loadouts. Winning D3 locks had p10 / median / p90 of 9 / 13 / 17. Rhythm paid in 55 wins; no winning run got more than 65% of finale Heat from it. One winner triggered no D3 socket. Replay the [Planner win](../tests/fixtures/seed-1000100-win.json) and [Greedy defeat](../tests/fixtures/seed-1000100-loss.json) on the same seed. Both production E6 fingerprints matched; the decoder also verified all 800 training strategy and comparison streams for C050.

The release bottleneck is still the skill cliff. Greedy won 7% and Planner 65%; opening and boss bursts exceed half of wins, even though the finale drops to 44.4%. Neither player fairness nor replay appeal follows from these bots. Next test: compare a low-stack setup drill that teaches one previewed placement with the current guided clear, measuring first unprompted scoring placement, Press survival and whether new players can describe a socket choice. Keep the current rules frozen for that comparison.
