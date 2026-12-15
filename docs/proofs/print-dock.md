# Active play: the next landing

[Fourteen candidate comparisons](print-dock-trials.json), not fourteen independent judges. The author rated narrow design targets, not enjoyment. History inspected: 8f4bd40, ad3503f, a64438c and the earlier [geometry proof](../strata-print-hud.md). The old first-lock pixel, preview, safe-pause and touch contracts are retained.

## Reproduce

Build with Node 24 and run `npm run package:offline`, then `npx playwright test --project=chromium print-dock.spec.ts --workers=1`. Chromium 158.0.8127.0, Canvas, reduced motion, controlled clock. Copy this spec to a64438c for the comparison. All three rejected that build; all three passed on the 65de979f offline candidate's production client. At 390×844, emulated safe insets of 47 top and 34 bottom yielded old margins of 24.94 and 24.95: about 22 and 9 px obscured. The replacement leaves at least 4 rounded px beyond the insets at all three injected sizes, even after moving in each direction. At 530×320, opening Drop/Left height was 1, now 100/48 with a 252 px tall board. The old unoccupied socket row showed zero notches rather than eight around the projected cell. Individual vertical SVG strokes have zero geometric width, so the spec checks CSS display, not Playwright's bounding-box visibility.

Actual game, fresh context, seed 17190. Try a clear → Drop → Try a turn → Skip, then LLL!!RRR!RR!WWLL! (arrows, W = X, ! = Space), Continue and enter the Press. In the after frames, the next Drop earns 1447 Heat, distinct from the prior zero. The same primary button occupied the same rectangle from live opening through the scoring setup and Press at nine sizes (see ledger). Pointer at 320 px, touch emulation at 366, 390, 530 and 568, keyboard on desktop. These are real-entry view checks, not evidence of physical finger accuracy, phone GPU speed, first-time learning or all possible content lengths. Earlier under parallel load two old-candidate standalone smoke runs auto-paused at startup; this controlled-clock route does not resolve that separate real-time observation.

| Frame | Prior | Current |
|---|---|---|
| Opening | [390](dock-base-390x844-start.png) | [390](dock-h14-390x844-start.png) |
| Left wall | [530](dock-base-530x320-move3.png) | [530](dock-h14-530x320-move3.png) |
| Before lock five | [1280](dock-base-1280x720-clear.png) | [1280](dock-h14-1280x720-clear.png) |

## Bounds and limits

Assume a valid 9×14 pose and its matching same-rotation vertical hard-drop projection. In one occupied column let b and t be the lowest and highest active rows, f the nonnegative descent and c = t − f the highest projected row. Only the unique cell at b emits a guide. If b ≤ c + 1 the two silhouettes overlap or touch vertically and no guide is drawn. Otherwise its top is (15 − b) × 56, its bottom (14 − c) × 56 and its height (b − c − 1) × 56. These are precisely the rows strictly between c and b. A settled cell here would block the descent of the cell at b, contradicting the legal landing. Each chevron's vertices lie 15–25 units above that bottom and 16–40 into its 56-unit column. Its four-unit stroke stays inside. All added bevel vertices lie in [3,53]². Each powered-row notch lies in [14,42] × [46,50] within its own tile; landing coordinates are skipped, settled and active opaque tile faces drawn over it. Gravity Well is excluded because its trigger is independent of the row. Shared outline edges are omitted iff the adjacent cell is also in the same silhouette. Board marks only read pose, socket and projection data and draw to graphics; they never advance the resolver.

At 530×320 with zero insets the side layout reserves 12 px padding, 5 gap, 54 rails and 297 for controls. Thus 162 px remain for nine columns, giving 252 px for fourteen rows. The 52 px Drop and five 4 px inter-button gaps leave 225 px for five equal 45 px top targets. The four lower targets span at least the same number of tracks. Other sizes and engine font metrics are checked finitely, not proven universally. The lock strip depicts 18 equal intervals for this catalog; the authoritative remaining count stays textual and the bar is hidden in unlimited practice.
