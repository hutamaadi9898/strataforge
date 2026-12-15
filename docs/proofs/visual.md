# Live board and projection

**Claim.** In the first playable (8f4bd40), a 1280 × 720 opening board occupied 297 × 462 px; the practice landing was three empty boxes. The revised renderer should make the desktop well wider than 390 px without hiding any actions and should show material identity within the landing. These are presentation changes, not a scoring or input experiment.

## Invariants

Assume canonical coordinates, a valid active piece and the existing synchronous hard-drop forecast. Only the projected anchor replaces the active anchor in the call to `poseCells`. The Mold, rotation, and rack are passed through, so the i-th projected cell carries exactly the material of the i-th active cell. Each cell is painted within its 56 × 56 logical square. The rendering routine neither calls a simulation transaction nor changes the incoming piece, rack or projection. A projected cell obscured by its actual active tile displays that tile, not a duplicate piece.

For the active outline, an edge is exposed precisely when the adjacent coordinate is absent from the current piece. A shared edge is tested in both directions and both tests find a neighbor. Boundary segments therefore do not cross the interior of a connected piece. The underlying grid and tile seams remain separate layers. This argument does not claim every glyph is recognizable to every player.

The rail formula is independent of screen size: given a well of height H, the center of row r measured from its top is H(14.5−r)/14. Each rail stretches to its stage's height H and uses this same percentage offset minus half its own label height. The test allows under one CSS pixel for browser rounding. This derivation assumes an unstretched nine-by-fourteen board, the same stage height for both rails and no external overriding styles.

## Bounded checks

Run `npm run build`, then `npx playwright test tests/browser/visual.spec.ts --project=chromium`. Set `STRATA_TEST_SWIFTSHADER=1` only in the isolated software-WebGL environment with matching Chromium support. The default AUTO path otherwise permits Canvas fallback. A Chromium binary without SwiftShader initially selected Canvas, which correctly failed the explicit WebGL assertion. With a software-WebGL-capable binary, all three visual cases passed on the initial candidate.

- Free 17190 on forced Canvas: open D1 and resize through 320×568, 390×844, 568×320, 640×360, 900×560, 1024×768, 1280×720 and 1440×900. The 1280-wide browser sample showed a 422 px well. The automated check covers all ten live controls (44 px minimum), board and forecast boundaries, and each row marker's center.
- Practice via forced Canvas and AUTO WebGL: sample the interior of projected C4–C6 on R2 without counting the outside borders. Expect marks with hollow centers either side of a solid slash. Under reduced motion, Space still earns 570 Heat without a running animation on the play region.
- These are emulated Chromium checks. They do not prove physical touch accuracy, performance on real hardware, universal legibility, every late-game text length or every possible viewport. For the integrated result, rerun on the exact selected build, including existing keyboard, touch, purchase and terminal-state tests.

### V01 regression: material colors in the miniature rack

Before the independently accepted V01 patch, the initial rack treatment on Free 17190 at 320 × 568 rendered the Short Rod's second cell (Glass) with Iron's rgb(90, 101, 114), not rgb(56, 217, 217). The new rack property test failed on this exact mismatch. The original released version did not contain a rack diagram.

Assumptions: ordinary author styles, no forced-color override, catalog values as shipped. The neutral rule `.mini span` has specificity (0,1,1), outranking an unscoped `[data-material]` selector (0,1,0). Scoping the five non-Iron selectors to `.mini [data-material="…"]` gives (0,2,0), enough to win on a matching ID. A cell has one material ID, so at most one of the five rules applies. The sixth, Iron, uses the default. The six backgrounds respectively match the shipped Iron, Coal, Gold, Glass, Acid and Slag values #5A6572, #262930, #F4B942, #38D9D9, #9BE524 and #3D3532.

The new test checks all visible miniature cells against the catalog before and after Hold at the eight listed sizes, not every material on every draw. In a private build applying the first selected CSS changes (V01, V02, V04–V09, V11) the formerly failing case and the three visual checks all passed. This component-level observation is separate from final merged verification.
