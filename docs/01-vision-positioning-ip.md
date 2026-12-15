# 01 · Why place a clear higher?

**Strataforge** is a browser puzzle roguelite for players who know how to complete a line but want a reason to leave it unfinished. In a 9×14 furnace you have 18 locks per Depth to earn Heat. Fill the bottom row now, or preserve a gap until you can clear through a bolted Conduit. Between Depths, move the bonus to a more dangerous row or change the minerals in a familiar Mold.

**Show this in the first playable minute:** a Short Rod bridges a gap, Coal burns on both sides, and the left rail pays out. The result attributes **150 of 570 Heat** to Row 2. This is a scripted lesson, not an expected first score. The player can skip it. [Interaction contract](05-ux-ftue-gamefeel.md)

## What would make this worth another run?

| Bet | What a player can do differently | What would disprove it |
|---|---|---|
| Heights change decisions, not just decoration. | Compare a safe low clear with a setup on a powered row. Move a socket's contents for free next Foundry. | Players can explain the bonus but never change a placement to earn it. Test with the paired board below. |
| A loss suggests a new plan. | Read the last lock and quota shortfall, then choose another build. | Players attribute the same loss to random draws even after seeing the breakdown. |
| The second Depth earns its complexity. | See which two gaps will survive the Slag Press, then prepare for the lift. | Players only notice the Press after it fires, or cannot tell whether the incoming row helps or hurts. |

**First audience:** solo, short-session puzzle players on keyboard or phone, not competitive speedrunners. Aim for a 3–5 minute successful three-Depth run; measure it separately from time spent across retries. Do not slow movement to inflate session length. The product bet is the decision about *where* to score; more Molds will not fix an unreadable decision.

## Decision test before expansion

Recruit 12 fresh players, six on touch and six on keyboard. Include both people who play falling-block puzzles weekly and people who do not in each group. Do not coach after launch. Test the [lesson and controls](05-ux-ftue-gamefeel.md), then this unranked comparison:

1. Use the lesson board with a single Spark Plug. Show it once at L2 and once at R4; alternate order across players. Hide numerical prediction only for this question. Ask which placement of the Plug benefits this clear and why. Reveal the two outcomes (570 vs 420). Neither trial changes real play.
2. During a normal run, note the **first** occasion with two legal landings, one clearing a powered row and one not. Ask which the player wants and why *before* committing. A reasoned rejection of a bonus because of danger counts as understanding, not as a powered clear. If no opportunity occurs, mark it missing, not a success. Count only row-bound Conduits whose own trigger condition is satisfied. A global Gravity Well bonus alone does not count. Compare legal placements reachable before lock, not hypothetical landings through occupied cells.
3. After the first loss, ask “What would you try next?” Record an actionable response (e.g. save the Rod for Row 2) versus a generic retry. For Depth 2, ask for the next lift's timing and open columns before the sixth lock. Use a separate practice start for anyone who did not reach that encounter; report these separately from organic reach.

**Gate:** require ≥10/12 correct comparisons with explanation, ≥8/12 deliberate height decisions, ≥9/12 correct first-lift predictions and ≥6/8 actionable responses from the first eight observed losses by distinct players. If fewer than eight lose, recruit additional fresh participants using the same protocol solely for this loss measure. Stop after 24 participants total; fewer than eight distinct losses then means insufficient evidence on this criterion. Keep the original twelve as the denominator for all other gates. **HOLD expansion** if fewer than 10 of the original 12 encounter a qualifying choice, even when ≥8/12 make a deliberate height decision. Revisit board opportunities and repeat the study with a fresh group before attributing failure to the tutorial. A failed test blocks expansion; change one variable, then retest on a fresh group. These thresholds are design decisions, not statistically representative evidence.

## Scope and identity

The free test ends at Depth 3. The six fixed sockets, six materials, eight starter templates, five Conduits, two vial types and one boss are enough to test the bet. Delay Daily seeds, share/export, social competition, expanded economy and Depths 4–8 until the [release and evidence gates](07-roadmap-telemetry-monetization.md) pass. No ads, purchases, accounts or mandatory analytics in this test. Here “purchases” means real-money transactions; spending Scrap in the Foundry is part of the test.

Art direction: a soot-dark cutaway foundry, six numbered bolted sockets, enamel heat gauge and metallic stamps. Mineral glyphs determine tile identity across shapes. Use original naming, layouts, sounds, silhouettes, lighting, type and copy. Reject copied interfaces, traced game art, third-party logos and lookalike marketing. Record creator, source, usage rights, attribution and proof for every external or generated asset; omit ambiguous assets. Keep private license evidence outside the public build. Check each distributed filename against that register and include required notices with the release. Before public distribution the release owner reviews titles, storefront imagery, licenses and any similarity concerns; escalate unresolved rights questions to qualified counsel. The working title, altered well size and original rules do not by themselves establish clearance.

There is no market or legal verdict in this PRD. Test the positioning with actual play; separate observed choices, audience reach and willingness to pay.
