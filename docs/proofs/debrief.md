# After a lock: payout and retry · P2.1 / P2.3

**Question.** With no scrolling or pointer adjustment, can a player see what happened, the amount or location that explains it, and a focused way to proceed? Does leaving the screen remove the old outcome without changing the game? This is a builder's test log, not an independent quality grade or a player study.

**Matched inputs.** Open a clean offline package with `?renderer=canvas`, use reduced motion and mute. Enter seed **17190**. Start → `LLL!!RRR!RR!WWLL!` (Left, Right, X = W, Space = !). Contrast **eight straight Drops** on a fresh run, same seed. At phone sizes use the equivalent on-screen touch controls. Read the active scene, not an arbitrary text match. The controlled Playwright clock steps 32 ms per input; this is not a latency benchmark.

**Before.** Revision `a64438c`, standalone SHA-256 `b23afd732b1fa94873066f333b8942dd5688eec6f931a33d0a277ac367d1d1ab`. The new regression checks on that revision failed: 1024×600 payout scrolled 16 px and Continue ended at y599.84, cutting its focus trim. At 568×320 autofocus scrolled 286 px past the quota. After losing, Menu and Export started at y322 in a 530×320 window. A seed 42 loss → reload → Continue saved run → Retry left “No room to spawn” in hidden #ending. That last issue was stale DOM, **not** another visible defeat. The relevant history also includes classic-rules retries and distinct random runs; keep the existing economy and input I19/I20 checks.

**After.** Screens below: Chromium 158.0.8127.0, Canvas, integrated test snapshot SHA-256 `fc278f64184d8e7d7277de2974bb5688ced394e70738dc59509b203b59b61be2` (not a release hash). Ten clean offline contexts: two routes at 320×480, 390×844, 568×320, 1024×600 and 1280×720. No page, console, request or network-dependency failures observed. All opened at scroll zero; on Continue the wallet was 35; on Retry the board was live with 18 locks and zero Heat, with no stale heading. The amount, quota and source rows fit before opening optional math. Expanded details can scroll.

- 568×320: [before](debrief-568x320-payout-before.png) / [after](debrief-568x320-payout-after.png). Touch Continue y234–279, with 1447/1200 Heat and 13 locks visible.
- 390×844: [before](debrief-390x844-result-before.png) / [after](debrief-390x844-result-after.png). Touch retry y555–600; the two highest cells are in Row 14.
- [1024×600 keyboard focus](debrief-focus.png): Continue y410–455. [320×480 touch](debrief-portrait.png): Continue y216–261.

## Fourteen candidate comparisons

Each ID is a distinct implemented or live CSS trial, not a viewport, route, test assertion, external judge or guaranteed improvement. Figures are local objective scores, in CSS pixels unless otherwise stated. Trials branch from the last usable variant; a partial improvement was not eligible to ship on its own. The same 17190 paths above were used before testing other endings. No test injected game state.

|ID|Candidate vs incumbent|Observation and decision|
|---|---|---|
|D01|Clear old fields and focus without forced scrolling vs original|Stale loss after retry 3/3 → 0/3 at 1024×600, 568×320 and 320×480. But in landscape Continue now ended at y573. Keep the reset; reject this as a layout fix.|
|D02|Compact one column vs D01|1024×600 Continue bottom y616 → 508. Landscape y573 → 444 still failed. Keep compact spacing for small windows only.|
|D03|Side ledger and a single landscape action row vs D02|568×320 Continue y444 → 268, result document height 342 → 320. Keep the split, not global tiny typography.|
|D04|Outcome, expandable formula, dedicated reward and actual final stack vs D03|On defeat: 0 → 126 visible grid positions. At 568×320 the seven-source/balance lines and Continue still fit (bottom y275). Keep the semantics. At 320×480 the button still ended y482.|
|D05|Short-portrait spacing vs D04|320×480 Continue y482 → 439, result document height 488 → 480. No smaller action target. Keep.|
|D06|Use more of tall portrait vs D05|390×844 body 14 → 16 px, snapshot cell 10 → 12 px, Continue still fully visible (bottom 695). Keep.|
|D07|Alternative thin row stamp and compass tip vs D06|Tip art took 320×480 result height 480 → 492 and 568×320 height 320 → 327. The smaller spark also faded beside the heading. Reject both.|
|D08|First occupied cell as marker vs D06|On the eight-drop path, 0 → 1 marked cells but **two** cells share the highest row. Reject this false singular emphasis.|
|D09|Move Continue immediately below the reward on portrait; try a top line on the diagram vs D06|390×844 gap from reward to Continue 278 → 13. Keep the action order. The trial line also marked four empty cells on the eight-drop stack, and the smallest focus ring was too close. Reject the line and retune spacing.|
|D10|Large (205 px) alternative stamp vs D09|320×480 document 480 → 482 px, with no gain in source visibility. Reject.|
|D11|Remove stamp for a larger amount vs D09|530×320 button bottom y275 → 268. Both fit; dropping the nine-tile clear motif lost the event cue. Reject.|
|D12|Separate starting wallet, earnings and balance; add focus clearance vs D09|320×480 reward-to-button gap 3 → 14 and 530×320 gap 5 → 16; both exceed the 6 px trim. Keep.|
|D13|Mark only occupied top cells, fit the two-line Press title and stamp the clear vs D12|Four false highlights → zero on the seed 17190 loss. At 320×480 the lock-12 overflow page shrank 483 → 480. Keep. A separate 21-route × 9-size keyboard stress run on this build saw no closed-panel overflow; this is not 189 more rounds.|
|D14|Share one clear graphic for payout and victory vs D13|Two inline copies → one. Isolated gzip-9 production bytes 596,787 → 576,425, saving 20,362. Keep. In Chromium the 210 ms stamp ran once with motion enabled, zero times with system or manual reduction; Continue did not move and entered a 35 Scrap Foundry in each case.|

## Constraints and reproduction

**Settlement proof.** For a directly paired winning D1/D2 lock report and state in the current catalog, let B be the wallet after Gold, before settlement. The resolver returns new balance N = B + base + (18 − locks used) × rate + capped overburn + unused Vent bonus + capped interest on B. It records payout P = N − B. All checked wallet values are safe integers. Recovering B as N − P is exact. The view applies the same five terms using those same fields, including B for interest. Thus the large +P does not re-credit Gold or confuse the gain with N. D1: 0 + 6 + 26 + 0 + 3 + 0 = 35. D2 spent-Vent witness: 35 plus 1 Gold gives B = 36, then 10 + 16 + 0 + 0 + 5 = 31 and N = 67. Changing the settlement formula invalidates this equivalence; keep the two arithmetic witnesses. The panel never transacts or auto-buys.

**Board proof.** Assume the contracted 14 bottom-first rows of nine settled cells, no active draw inferred. Reading row r from 14 down to 1, column c from 1 to 9, writes index 9(14 − r) + c − 1. Quotient and remainder uniquely recover r and c; every index 0…125 occurs once. The first occupied row encountered is the greatest occupied row. Only occupied cells at that row get the marker. Empty boards have none. Column labels describe settled cells, not the exact failed spawn footprint. The board is rebuilt from the final logical grid, never from a stale canvas or an assumed future piece. Advice is conditional on the real cause and Vent state. Reload has no last-drop report: hide its disclosure instead of inventing one.

**Boundary.** The debrief writes DOM only. No simulation, storage, random or replay calls. Each screen change clears headings, values, snapshot children, accessible snapshot name and open disclosures before showing the next screen. Continue and Retry use the existing handlers. Read the [browser property tests](../../tests/browser/debrief.spec.ts) for checked dimensions, terminal causes, full 126-cell comparisons to the actual saved run, Hold loss, seed bounds 0 and 4294967295, replay-safe retry, focus, and the touch-only path. Reproduce with `npm run package:offline` and `npx playwright test tests/browser/debrief.spec.ts`. The assertions are finite. No physical phone, screen reader, frame-rate, desirability or retention claim follows.

**Verification.** The integrated snapshot above passed production type checking, bundling, offline packaging and 21/21 focused checks (seven each in Chromium, Firefox and WebKit, with Canvas selected). Three Chromium checks copied onto the unmodified baseline each failed at the expected boundary: 1024×600 payout trim, 530×320 result actions and seed 42 retry text.
