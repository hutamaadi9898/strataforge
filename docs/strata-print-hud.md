# Strata Print: HUD checks

**Target.** Put both ways to start inside the first viewport. Give Drop at least
1.25× the area of Left at 390×844 and 1280×720 and grow the miniature cells
to at least 12 and 16 CSS px respectively. Keep the board geometry and
all ten targets, with margin above the original 44 px floor.

**Counterexample and resolution.** On `ad3503f`, a fresh Chromium Canvas
launch at 568×320 placed Start at y=406..450, with Try also offscreen. The
ten-key bank on seed 17190 had a minimum target of exactly 44 px and equal
Drop/Left areas. Both cases in `tests/browser/strata-print.spec.ts` failed
when copied unchanged onto that build. The new arrangement puts Start at
y=149..194 and Try next to it. The layout uses a CSS minimum of 45 px;
the new test checks 44.5 to allow subpixel browser rounding. The existing
44 px regression check remains in place. History for the presentation files:
`8f4bd40`, `ad3503f`; repository issue search returned no issues.

## Four layout passes

1. Keep the cut-letter mark, large Start and grouped movement controls.
   Discard the title illustration at full strength behind play: the bright
   square competes with the miniature preview on phones.
2. Crop and quiet the background in play. Keep the success print and
   illustrated Foundry stock, but reject the single tall inventory:
   927 px of document at 1280×720 and 938 px at 390×844.
3. Split desktop inventory and tighten portrait spacing. Both documents
   now fit their 720 and 844 px viewports, but the desktop sheet still
   inherits a generic width cap.
4. Relax that selector, use the wider desktop sheet and keep separate
   preview slots. Reserve forecast space to avoid displacing the well.
   The artwork and its function are described in [the asset note](strata-print-assets.md).

## Checks and scope

Build the app and run `npx playwright test strata-print.spec.ts --workers=1`.
Both properties passed at the 12 checked viewport sizes in each of Chromium,
Firefox and WebKit (six tests). The test measures rectangles, not human
readability, finger accuracy, or a guarantee for arbitrary font settings.

For the offline check, open `Strataforge.html?renderer=canvas` in Chromium
with reduced motion. Set seed 17190, try the clear, Drop, start the run,
pause and resume. Play `LLL!!RRR!RR!WWLL!` (L/R arrows, W = X, ! = Space).
Observe the forecast just before the last Drop, then the payout, Foundry,
Next Depth and repeated Drop through loss. Rounded CSS pixel observations
for opening, forecast and entry to the Press were identical:

| Viewport | Board x, y, width, height | Controls x, y, width, height |
| --- | --- | --- |
| 1280×720 | 422, 21, 436, 678 | 930, 313, 256, 291 |
| 390×844 | 38, 144, 314, 488 | 6, 704, 378, 115 |
| 320×568 | 62, 103, 195, 304 | 6, 463, 308, 95 |
| 568×320 | 40, 14, 188, 292 | 267, 203, 295, 100 |

Small **menus** can scroll: Foundry measured 972 and 851 px high on the
last two sizes. Active play did not require scrolling. This is a browser
check, not a physical device test or a player rating.

## Cell geometry proof

Assume the existing 9×14 logical board, one-based legal column c and row r,
56-unit cell sides and ordinary graphics coordinates before rasterization.
The tile origin is ((c−1)·56, (14−r)·56). Increasing c by one advances x by
56; increasing r by one subtracts 56 from y. Thus consecutive interiors
are disjoint and the union of the closed cells is [0,504] × [0,784].
The tile face spans local coordinates [2,54] on each axis. Its optional
two-unit rectangular stroke extends to [1,55]. All new bevel rectangles
and the corner triangle have vertices in [3,53]², so by convexity their
entire areas stay inside the tile. The grid intersections are independent
background marks at (56i,56j) ± 1.5, with i=1..8 and j=1..13; even the
outermost extents lie within the board. None of these draw calls changes
the logical origin or writes to the run, rack, or forecast. This proves
the bounds for those marks, not a bound on antialiasing, a renderer timing
guarantee, or a constraint on intentionally shared row highlights.
