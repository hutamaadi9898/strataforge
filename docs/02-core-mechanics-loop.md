# 02 · Playing a run

**Player decision:** take the safe row now, or leave a gap so the next lock can fire a higher socket? The board does not slide after every placement. A clear collapses the whole pile, including bridges you deliberately left.

This is the resolution contract for the three-Depth slice. [Scoring and purchases](03-systems-math-economy.md) define values; [content](04-content-bible.md) defines IDs; [controls](05-ux-ftue-gamefeel.md) map player actions; [architecture](06-technical-architecture.md) defines replay encoding. The lesson is separate and never advances a run.

## M1 · Start and draw

- Start at Depth 1 with 0 Scrap, eight starter templates at default paint, Spark Plug at L2 and five vacant sockets. The six physical mounts are **L2, R4, L6, R8, L10, R12**, in that order. There is no opposing socket on the same row.
- At each Depth, clear the board and held piece, reset Heat and locks taken to 0, grant one Vent and 18 locks, load this Depth's quota and gravity, then spawn the first draw. Carry only the run's seed/continuing bag RNG, history/statistics, Scrap, painted templates and mounted build across Depths. No mid-Depth shop.
- Discard any remaining bag at the boundary. To draw when empty, copy the **eight starter IDs in data order**. Shuffle once, swapping indices `i = 7 .. 1` with `j = floor(nextUint32() × (i+1) / 2^32)` in descending order using the bag stream in §06. Consume from index 0. No extra RNG for previews, animation, lessons or the Press.
- A bag is a permutation, not a ban on consecutive identical shapes across bag boundaries. Draws read the rack's current paint. It cannot change during a Depth. Hold stores a draw, not a ban on the template appearing in the next bag.
- **Hold** is legal once between locks, including before lock 1. Store the outgoing draw. If the tray was empty take the next draw, else take the stored draw without consuming the bag. Spawn it unrotated with fresh timers and the hold-used flag set. The next ordinary spawn after a lock clears that flag. For any live piece, draws consumed this Depth equal locks taken + 1 + (tray occupied ? 1 : 0). After the first empty Hold there have been two draws, zero locks. After locking and swapping with a full tray there have been three draws, one lock. Hold neither spends nor restores a lock or Vent.

## M2 · Coordinates and movement

Board coordinates are integers: column 1 at left, 9 at right; row 1 at the floor, 14 at the ceiling. Grid indexing is `grid[row-1][col-1]`. No hidden cells, wrap or out-of-bounds occupancy. Row 14 may be occupied. A blocked spawn, including one from Hold, is a `spawn` defeat. Only a Press that would push a cell past row 14 is an `overflow` defeat.

A piece's anchor is the lower-left of its tight bounding box. Template offsets are zero-based, y up; pair each with its material **by original cell index** throughout rotation. At zero rotation and width w, height h, spawn at `(1+floor((9-w)/2), 15-h)`. Test all cells for emptiness and bounds. Failed spawn, including Hold, ends the run immediately; no spawn kick or rescue prompt.

- A lateral move tries one column. Down tries one row toward the floor. Invalid translations leave pose unchanged. Grounded means precisely that Down is illegal.
- Rotate from the current box: clockwise `(x,y) → (y,w-1-x)`; counterclockwise `(x,y) → (h-1-y,x)`. Swap w and h; apply each [kick](../data/crk-kick-table.json) to the **original anchor**, not the preceding attempt. Only `beam_4` uses longBeamOffsets. Both directions use the same ordered table. Skip positive vertical offsets unless initially grounded and still entitled to a lock reset. Take the first legal result or change nothing. A square's paint still rotates. On an empty board the horizontal Beam cannot turn on its spawn row. Its vertical form first fits at anchor row 11 (150 ms of continuous Soft Drop); the Short Rod first fits from row 13 via the −1 kick (50 ms). If the ceiling blocks rotation, show “Lower to turn” without queueing an automatic turn.
- Hard Drop projects straight down to the last legal row and locks there immediately, even at distance zero. Distance, elapsed time and drop style never add Heat.

## M3 · When time runs

Advance only active play in integer 1 ms ticks. An explicit Inspect or Pause, blur, hidden document or wall-clock gap **over 250 ms** freezes play. Discard the triggering long gap, not the game timers. Flush held controls and pending gameplay; release Soft Drop on the first resumed tick. Resume explicitly, with no catch-up. Hover alone never freezes. Lesson, Foundry, end screens and presentation holds never advance gravity.

1. Apply discrete commands in recorded sequence before gravity. Left/right press acts once, repeats after 130 ms then every 25 ms; most recently pressed direction wins. Returning to a still-held direction rearms the initial delay. Generate repeats before logging and never synthesize them again on replay. A successful Hold or Hard Drop ends the tick; ignore all later play commands for the outgoing piece.
2. Otherwise increment fall elapsed by 1. At threshold (Depth interval, or 50 ms with Soft Drop on), reset elapsed to 0 and try Down once, even if blocked. Soft Drop uses the existing elapsed value; never fall multiple rows in one tick.
3. If now grounded, increment grounded time by 1. At 500 ms, lock. Airborne time suspends this counter; it does not erase it. Only a successful lateral move or rotation **starting grounded** resets it to 0 and spends one reset, at most 12 per active draw. Failed moves spend nothing. Spawned pieces start with both timers and reset count at zero, Soft Drop off. No replacement moves or falls on its spawn tick. Boundary check: with 499 grounded ms, 11 resets used and a successful grounded sidestep that stays grounded, finish at 1 ms and 12 resets. Start instead at 499 ms with all 12 spent: the same legal sidestep moves, then locks.
4. **Vent** is a command in step 1, legal on a nonempty settled grid with a charge. Delete the highest two occupied row indices (one if only one exists), consume the charge and re-evaluate support. No compaction, reaction, Heat, Scrap, lock spend, timer reset or change to the active pose. It cannot interrupt resolution. With settled rows 1, 4 and 7 occupied, Vent deletes 7 and 4, not 7 and empty row 6. If this removes support at 499 grounded ms, suspend the counter until contact or a valid reset. Invalid commands have no game effect.

## M4 · Atomic lock and reactions

Lock writes the piece, advances the 1-based lock count k and leaves `18-k` remaining. Resolve all below before accepting new gameplay input. A forecast runs this same Hard Drop transaction on a copy, including end checks, never mutating the live state or RNG.

1. Snapshot the settled grid. Find **all** rows with nine cells. If none, this lock earns no clear rewards; leave all gaps untouched and go to M5. Otherwise this set is step 0.
2. Read all full rows from one immutable snapshot. For logs traverse low rows first and columns left to right. Score every full-row cell exactly once. A row-bound Conduit can affect this step only when its **own physical row** is in that set and its condition is met. Gravity Well alone is global and only on step 1. The triggered list contains each **effective** socket once, sorted by height for this step. Do not light Bellows with zero valid ignitions, Crusher with no Slag, or Glassblower below threshold. A Conduit may fire again if its row fills anew on step 1.
3. Coal adds one ignition per horizontal in-bounds, non-Slag neighbor in its own row. Count directed pairs: adjacent Coal can ignite one another; two sources may hit the same neighbor. Ignition never recursively activates a material.
4. Glass marks one occupied cell directly above; Acid marks one directly below unless Iron. Slag is vulnerable to both. Ignore out-of-bounds, empty and already full-row targets. A contested target is dissolved if Acid is eligible, otherwise shattered. Remove a target only once. A collateral cell never awards its base, Scrap or own reaction. For reproducible reports, sort each distinct collateral list by ascending row then column in original step coordinates. No position can appear in both lists. Acid's successful-dissolve bonus is separate.
5. Calculate the step under §03, then remove all full rows and the union of collateral targets simultaneously. In **every** column pack survivors against the floor, preserving bottom-to-top order. No lateral movement. Snapshot again; if full rows now exist, process them together as **step 1**, using their new row numbers and the same rules.
6. Stop after that follow-up. A remaining full row is a rules error, not a third scoring step. For each step verify occupancy: after packing, cell count equals the snapshot count minus nine per full row minus distinct collateral removals. An overlap between two reactions is one removal, not two. After packing, the full rows are exactly 1 through the shortest column's height. Removing all those rows empties at least one column, and collateral removal cannot refill it. Therefore a lock has 0–2 scoring steps and 0–1 cascades.

## M5 · Outcome order

After **all** scoring and Gold, process the table in order. Nothing after a terminal branch is sampled or applied.

| Priority | Condition | Result |
| --- | --- | --- |
| 1 | Heat ≥ target | Depths 1–2: pay once and enter Foundry through the payout summary. Depth 3: victory, no payout or shop. Winning on lock 18 counts. |
| 2 | k = 18 and short of target | Defeat by exhausted budget. No new draw. |
| 3 | Depth 2 only, k = 6 or 12 | Apply Slag Press below. Lose immediately on overflow, else proceed to 4. |
| 4 | Any remaining case | Draw and spawn. Fail on overlap; otherwise continue at this Depth. |

For the Press, inspect the **post-clear** top row. If occupied, record overflow without shifting or clipping the grid. Otherwise translate every survivor up exactly one row, insert seven Slag in row 1 with gaps at columns **2 and 8** after lock 6, **3 and 7** after lock 12. Do not compact or score the injection. The next spawn checks this shifted board. A player can plan around the visible gaps or Vent **before** committing the lock.

Defeat or victory ends the run. Retrying starts with the M1 loadout, not the last Foundry build.
