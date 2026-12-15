# Inspect the landing · P2.3

**Falsifier.** From a real run, open Inspect and move right. The selected square, its row and column, and the spoken coordinate must identify the same cell without time advancing. Repeating a forecast must not mutate the board, clear the visible forecast or close the player's open text board.

## Before and after

On `a64438c` (offline SHA-256 `b23afd732b1fa94873066f333b8942dd5688eec6f931a33d0a277ac367d1d1ab`), fresh seed 17190, Start → I → Right changed Column 4, Row 1, landing iron to Column 5, Row 1, landing coal. The only painted cursor was behind the opaque dialog. At 320×480 the four inconsistent direction buttons consumed 185 px vertically. At 530×320 Read started at y318, below the dialog. On seed 42 at 390×844: I → expand Settled board → Read forecast again. With frames held, the visible forecast became empty. Advancing 32 ms collapsed the reference. The replacement updates a separate polite region on activation, leaves the visible paragraph unchanged throughout and preserves the open reference.

The prior Inspect focus and inactive-canvas checks from `ad3503f` and `a64438c` remain applicable. These changes affect the view only, not the seed, rules, saves, renderer or replay format. The map is visual only. The existing live cell text, textual board and labeled buttons remain the nonvisual controls, not another 126 Tab stops.

## Checks and bounds

- Run `npm run package:offline`, then `npx playwright test --project=chromium tests/browser/inspector.spec.ts`. Chromium 158.0.8127.0, Canvas, controlled frames. Integrated working snapshot: 8/8 plus the 2/2 added grounded cases. Test outputs include full viewport captures. [Phone](inspect-phone.png) · [landscape](inspect-landscape.png) · [laptop](inspect-laptop.png). Screens are from integrated offline SHA-256 `cf36e4b26544b2a1ab5cbe371af087b63c5b4cfc294a3bf3893bfcf10cfa7aa6`, not a claim about a later release hash.
- Seed 17190, Start, `LLL!!RRR!RR!WWLL` (L/R horizontal arrows, ! Space, W X, 32 ms between play actions), I, Right. C2 R1 settled coal → C3 R1 landing glass, two scoring rows, +1447. Walk bottom to top alternating directions for all 126 cells plus edge attempts. Match the sole marker, both highlighted axes and live text to the checkpoint. After 10,000 ms paused, Escape → Resume → immediate I produces the byte-identical checkpoint. Only an explicit Resume → Space commits the +1447.
- Pointer at 1024×600 and touch emulation at 320×480, 320×568, 390×844, 530×320 and 568×320: compare the initial checkpoint, move in all four directions, attempt to pass the floor and tap the map. Check ≥44×44 targets, no direct map activation and a single Drop only after resuming. Inspect again and verify three settled cells. Seed 42 also verifies repeated readback, Tab into expanded details, ArrowUp returning the cursor to view and Escape returning focus to Inspect. Hold Down for 672 ms on fresh seeds 0 and 4294967295 to check coincident active and landing cells at ground contact.
- The checks inspect DOM state, visibility, browser input, renderer screenshots and saved state. They are not a physical-phone, speech output, comprehension or enjoyment test. Long breakdowns and secondary details can scroll. No ordinary keyboard, pointer or touch pan changes the run.

## Matched builder comparisons

[Measured overrides and outcomes](inspect-search.json). A is the in-dialog projection before compact scoring refinements. B–K are ten distinct layout candidates applied one at a time and removed on the same scored C3 R1 position. D and H cover disjoint portrait and landscape conditions. Keep a change only if it removes measured clipping without losing the board, score, target sizes or stable pan controls. Keep the incumbent on ties. Units are CSS px; `hidden*` is the positive bottom-edge overrun relative to the dialog interior, not the amount of text lost. `shift` is the change in pan y after Left. Multiple widths are witnesses, not extra rounds. These are builder experiments, not independent reviewers or game-quality ratings.

| ID | Candidate against A | Before → after | Decision |
|---|---|---|---|
| B | One wide portrait pan row | 320×480 forecast overrun 0 → 44 | Reject |
| C | Larger portrait map | 320×480 pitch 16 → 18.9, forecast overrun 0 → 33 | Reject |
| D | Close short portrait spacing and leading | 320×480 Read overrun 45 → 0; smallest target 50.1×45 | Keep |
| E | Read before score | 320×480 forecast overrun 0 → 45 | Reject |
| F | Large landscape two-by-two pad | 568×320 forecast overrun 0 → 25 | Reject |
| G | Read next to legend | 530×320 forecast overrun 0 → 14 despite fitting 568×320 | Reject |
| H | Read beside pan controls | 530×320 and 568×320 Read overrun 25 → 0 | Keep, align to 45 px button height with shorter visible label |
| I | Shrink cursor shelf to content | 530×360 pan shift 0 → −20 | Reject |
| J | Fixed 18 px landscape tiles | 568×320 map overrun 0 → 39 | Reject |
| K | Extra-large desktop tiles | 1024×600 map overrun 0 → 24; 1280×720 0 → 13 | Reject |

L was a visual probe, excluded from the ten. Its dark outline improved separation against the yellow clear row but replaced tile shadows. The final outline uses a pseudo-element so it cannot erase the inset material marks. Rechecking the combined changes put the scored Read button at y409–454 on 320×480 and y150–195 on both short landscapes, with the whole map and score visible.

## Invariants and assumptions

For a legal immutable Crucible state, grid rows index the bottom at 0. Assume pose offsets are legal and the synchronous forecast is deterministic for that state. The outer loop visits each row from 14 to 1 exactly once; the inner loop visits columns 1 through 9 once. After the row label, element index within the grid is `10 × (14 − row) + col` (zero-based). Different row blocks are disjoint, and within each block each column is unique. Ten tracks and one trailing label row give the matching spatial order. Active and projected membership are independently derived from the same piece and rack at its current anchor and the report landing. Settled cells use `grid[row−1][col−1]`. Where current and landing overlap, the visible glyph is current, the landing edge and both data values remain, and the text names both. The only row accents are the initial clear rows, never a later cascade mapped onto today's cells.

The cursor starts at a valid landing anchor; pan clamps by one unit to the closed intervals 1–9 and 1–14. Inductively every visited pair exists exactly once. Removing every prior marker and selecting the unique pair and corresponding axis labels leaves exactly one of each. The board cache is keyed by immutable state identity; a change of draw or board creates a new state, so a new inspection replaces the projection. With the dialog in Inspect, the existing live guard prevents simulation ticks. Neither painting, selecting nor speech replay calls an action, timer, random source or persistence adapter. The old re-read counterexample is eliminated by writing only the status node; no deferred callback can rebuild details after Escape.

## Resize counterexample and recovery

At 844×600, seed 239103 → Start → Right six times → Space → Left → I → Tab nine times. Mute has the visible keyboard ring. Resize to 568×320. On the pre-fix offline artifact `65de979fdfeda9ebdf1c39250feba366866c24bc2951bce3d3deca55a0aaa719` the focused checkbox moved to y363–380 while the dialog ended at y310. Escape left the panel scrolled 30 px with the Paused heading starting at y5 behind the dialog top. The new regression in `inspector.spec.ts` failed at the first 568×320 hit test against that artifact.

Instead of resetting keyboard selection on every resize, use nearest-edge scrolling of the current control or its containing label, only inside an open pause dialog. Switching between Inspect and Pause returns to scroll origin before restoring focus without an implicit scroll. On isolated candidate `db87ac5d9e9ee05fffd54b721238b7d8531ccc0b20d3feb996a5ae6e2828abbf`, Chromium 158 Canvas with both real time and controlled frames: [Mute](inspect-resize.png) stayed focused at y273–290. Escape restored [Paused](inspect-escape.png) at y35–72 with scroll 0, Inspect focused, 17 locks remaining. The bounded test also rotates through 390×844, 530×320, 844×600 and 568×320 checking the 6 px focus ring allowance, hit point, no overlap, return to Inspect and an unchanged checkpoint. This is not an arbitrary magnification or virtual-keyboard proof.

### Separate input timing control

Parallel QA on the pre-fix artifact observed Chromium I08 with Pause already open at Down release; WebKit I11 and I26 opened Pause during the first Inspect or move key. I08's nominal 100 ms wait took 296 ms at the test-runner boundary. That is consistent with the interruption guard, not a direct measurement of one animation frame. Isolated real-time reruns on the same artifact passed Chromium I08 and standalone file startup, and WebKit I11 and I26. A separate repetition collided with a rebuild before the seed field loaded; that trial is excluded. The three specified input witnesses now use the existing route clock, retaining real key events and every original assertion. They verify command semantics, not real-time responsiveness. File startup and the deliberate 275/500/1000 ms stall-and-Resume witness are unchanged.
