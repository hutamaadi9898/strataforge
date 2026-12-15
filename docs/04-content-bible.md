# 04 · The three-Depth catalogue

Use this page to design a tooltip, a test board or a Foundry choice. [Resolution](02-core-mechanics-loop.md) defines event order; [scoring](03-systems-math-economy.md) defines arithmetic. The five version-2 files in [data](../data/) supply the IDs, constants and ordered lists. Treat disagreement as a build failure, never as permission to pick a convenient value.

Reject mixed schema versions, duplicate IDs within a collection, dangling references and unknown effects before constructing a run. Test by changing only the Bellows ID in the shop list: loading must fail with the offending path, not silently remove an offer.

## Six materials

Only cells **in full rows** contribute their base Heat and activate reactions. Breaking an adjacent cell does not collect its reward. Read the pre-removal board for the whole step. The tile mark must remain visible without animation or color. Compare the six glyphs at the minimum supported cell size in grayscale; if Coal and Slag are confused, change the mark, not just the hue.

| Material | Heat | Mark on the tile | On a full row |
|---|---:|---|---|
| Iron | 25 | Square rivet | Resists Acid, not Glass. |
| Coal | 35 | Ember core | +40 per occupied left or right neighbor except Slag. Count each source → neighbor separately, including Coal → Coal. No further propagation. |
| Glass | 40 | Diagonal slash | Shatter the occupied cell directly above, including Iron. |
| Gold | 20 | Stamped diamond | +1 Scrap, capped at six from Gold across the entire drop. Synthetic cap test: five Gold in the first step and two in the next grant 5 then 1, not 5 then 2. |
| Acid | 30 | Three bubbles | Dissolve the cell directly below unless Iron. +50 per successful dissolution, including Slag. |
| Slag | 0 | Jagged crack | Blocks ignition credit. Counts toward a full row and clears normally. |

Off-board, empty and already clearing targets give no removal or bonus. If Glass and Acid mark the same cell, apply one removal: valid Acid wins; on Iron, Glass wins. A Coal–Iron–Coal segment earns +80 for the shared Iron alone.

## Eight molds, one bag

The bag starts with one of each template in [molds.json](../data/molds.json). The following diagrams read **top row first**, separated by `/`. Dots are holes. I = Iron, C = Coal, G = Glass, A = Acid, $ = Gold. These are starting materials, not a constraint on later paint.

| ID | Name | Spawn silhouette |
|---|---|---|
| `wedge_3` | Corner Wedge | `I./IC` |
| `bar_3` | Short Rod | `IGI` |
| `beam_4` | Smelter Beam | `ICIG` |
| `ingot_4` | Cast Ingot | `C$/II` |
| `anvil_4` | Anvil Head | `.G./ICI` |
| `bracket_4` | Iron Bracket | `..I/IIC` |
| `step_4` | Offset Step | `.IA/GI.` |
| `crucible_u5` | Crucible Basin | `G.G/CIC` |

Check an unpainted bag: 31 cells = 16 Iron, 7 Coal, 6 Glass, 1 Gold and 1 Acid. Slag enters only through the Press. At import, require one material per offset, unique integer coordinates, both minima zero, width equal to one plus maximum x and a single edge-connected component. A duplicate cell is invalid even when the array length is unchanged. Zip offset `cells[i]` to `defaultMaterials[i]` before rotating. Local origin is the lower left, zero-based. Only the Smelter Beam uses the [long beam offsets](../data/crk-kick-table.json); Short Rod uses standard kicks. When only [−2,0] and [0,1] are legal on a grounded rotation with a reset left, the Beam must choose [−2,0] and the Rod [0,1]. This is an offset-selector unit test, not a claim of a reachable board. Materials stay attached to the same cell index through all four orientations. A clockwise turn of Cast Ingot changes `C$/II` to `IC/I$`. Four turns restore the starting pattern; a rotation that preserves square geometry must still rotate the materials.

## Five conduits

Six sockets, ordered by height: **L2, R4, L6, R8, L10, R12**. Only one conduit fits each socket. Mounting a conduit on a wall never makes a different row on that wall eligible. Socket tiers are display labels. An L6 Spark is worth the same +150 as an L2 Spark, but only on row 6. There is no right-hand row 10 socket.

| Conduit | Scrap | Trigger and scope |
|---|---:|---|
| Spark Plug | Free at L2 | Clearing its row adds 150 before multipliers. |
| Bellows Vent | 7 | Double Coal ignition credit in its clearing row, not base Heat or other rows. |
| Slag Crusher | 7 | +90 for each Slag in its clearing row. Dissolved Slag elsewhere does not count. Seven Slag plus two Iron in this row add 630 from Crusher on top of 50 base. |
| Glassblower | 8 | Two or more Glass in its clearing row multiply the whole step by 8/5 once. One Glass on each of two clearing rows does not qualify. |
| Gravity Well | 10 | The sole exception to row matching: multiply the one follow-up step by 2 once, from any socket. Never affects the initial clear. |

Foundry visits follow D1 and D2. Show unowned conduits in table order, then one Coal Vial and one Glass Vial at 4 Scrap apiece. A vial changes one or two distinct cells on a single template for the rest of this run. Do not charge for an invalid selection. Paint is an overlay: never overwrite defaults or change geometry. Give a preview of the resulting silhouette before purchase. Example: paint cell 0 of Short Rod Coal. `IGI` becomes `CGI` for 4 Scrap. Repeating that choice next visit changes nothing: keep both the Scrap and the vial. Starting a new run restores `IGI`.

## Slag Press · D2 only

Before a scheduled push, show its two gaps on the board. After nonterminal lock 6, insert a bottom row with gaps at columns **2 and 8**; after nonterminal lock 12, **3 and 7**. The other seven cells are Slag. With S = Slag and a dot = gap, the masks read `S.SSSSS.S` then `SS.SSS.SS` from column 1 on the left. The pair of openings is wider than any mold: plan separate placements or a gravity fill. Before the next push, leave room to raise that row into Crusher or aim Acid above Slag. A D2 victory on lock 6 skips that push. D3 is a standard Depth and ends the slice.

## Deferred, not loadable

Depths 4–8, Dampener, Rust Tax, Quake Kiln and Crucible Lord need their own tuning and timing tests. Further candidates: Smelter Tax, Acid Injector, Counterweight, Overclock Coil, Prism Refract, Midas Crucible and Thermite Core; Pin, Cross, Hook and Monolith molds; and cast, melt, sell and reroll actions. None belongs in a slice draw, shop, save or forecast. Reject an injected `prism_refract` socket or a saved Depth 4 even if the payload declares schema 2. Preserve the last valid save and offer a fresh run; never coerce it to Depth 3. Do not restore the old late-game quotas without legal, replayable boards and a separate balance study.
