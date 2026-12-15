# First playable · evidence and limits

**Baseline:** `a1292b8` has the requirements, data, evidence lint and no playable client. Its three local commits contain no prior game implementation or fixes to backfill. This record covers new behavior, not a claim about external issue history.

**Claim under test:** a player can make the guided +570 clear, then complete a normal three-Depth run from a menu seed, without a server after loading. The same rules and data must survive production bundling, browser input, Foundry confirmation, persistence and retry. This is a prototype check, not release sign-off.

**Identity:** `slice-1`, schema 2, catalog SHA-256 `d25f1ac59c14679c3a2dfa80fb45fa7dc308dde008cd834874cb776a56f9b912`. The [original fixtures](../specs/verification-fixtures.md) give the expected values. Compare the [accepted stream](../tests/fixtures/seed-17190.json) and [lock and transaction reports](../tests/fixtures/seed-17190-locks.json), not a snapshot of the score alone.

## Reproduction

From a clean checkout with Node 24 and a supported Playwright browser:

```sh
npm ci --ignore-scripts
npm test
npm run package:offline
npx playwright install chromium
npm run test:browser
python3 -m unittest discover -s tools -p 'test_*.py'
python3 tools/lint-evidence.py a1292b8 HEAD
```

`package:offline` runs the strict checks and production build before folding the emitted script and stylesheet into `dist/Strataforge.html`. To repeat with an existing Chromium executable, set `CHROMIUM_PATH`. Set `STRATA_TEST_SWIFTSHADER=1` only in an isolated test environment to enable software WebGL. For the broader matrix install Firefox and WebKit with Playwright and run `npm run test:browser:all`. The [browser suite](../tests/browser/playable.spec.ts) writes reproducible captures under `test-results/`, including opening and first-lock frames. Results are configuration-specific.

## Observed on 2026-12-15

Linux x64, Node 24.24.0, npm 11.21.3, TypeScript 6.0.3, Vite 8.4.3, Phaser 4.3.0, Vitest 5.1.2, Playwright 1.66.0 with an existing headless Chromium 158.0.8127.0. The Playwright CDN returned HTTP 403 for bundled Chromium, Firefox and WebKit here. Firefox and WebKit were **not verified**. No physical device, participant or production account was involved.

| Check | Observed result |
| --- | --- |
| Build | Strict and core-only checks passed. The import-boundary negative control caught its transitive renderer. The production build emitted one large JS chunk and a Vite size warning. Required HTML, JS and CSS totalled 431,225 bytes gzip-9, counted once each. This is transfer size, not a load-time measurement. |
| Standalone | 1,614,272-byte HTML including dependency notices, SHA-256 `9fcb65c3b1350677e2fb0faca9575b572de18be46e2d6cb84adb381738571d62`. Opened over `file:` with the browser offline, started Free 42 and committed a lock without HTTP requests. |
| Unit and property checks | **49 passed** across five Vitest files. The [bounded stability test](../tests/stability.property.test.ts) included 10,000 forecast/lock comparisons on seeds 0–701. Its 49,540 attempted commands included 7,210 rejections. This is a robustness check, not an independent balance sample. |
| Production browser checks | **12 passed** on Chromium. AUTO selected software WebGL and a separate query forced Canvas. Captures confirmed the Wedge at the lower left after X, Z, three left moves and Space. Screenshots sampled the first column: two occupied rows and empty row 3, not a blank frame. A tightened payout test also forced context loss, confirmed Canvas fallback and preserved the one 35-Scrap payout. |
| Evidence checks | **8 passed** for the Python linter. Change coverage and whitespace checks passed against a temporary snapshot of the working tree relative to the baseline. This validates links and scope, not the proof contents. |

### Browser observations

- At 1280×720, seed 42, the guided clear gave 570 Heat including 150 Spark Plug. No run was saved during practice. The suite covered Hold rejection on a second attempt, Inspect, Escape, blur, resume, a canceled pending Drop across Hold, Vent, pausing and restoring a saved run, malformed JSON, denied storage, a loss and retry.
- On emulated touch at 320×568, 390×844 and 568×320, seed 17190, tapping practice Drop left the breakdown in view until a separate Start tap. Board tap, slide-off and cancellation did not spend locks. One new tap spent one. Three [pre-fix regressions](proofs/practice-touch.md) were reproduced in an isolated copy and passed after correction: the touch transition, multiplier label and desktop Drop visibility.
- On Free 17190, keyboard play and pointer shopping followed the fixture's action order. Connectivity was cut before command 17, the first winning lock. D1 and D2 exited at 1,447 and 4,850 Heat with 35 and 52 Scrap before purchases. The occupied L2 purchase was declined. D3 ended in victory with **12,460 total Heat and 49 Scrap**. No analytics requests were observed. The exported replay verified the same 86 semantic actions. Real browser event times differ from the fixture's one-input-per-tick schedule.
- Separately, the browser accepted the exact 81-tick fixture as a checkpoint, validating the canonical replay and snapshot. In a different run the 7-Scrap Bellows purchase and free swap left 28 Scrap after reload with Spark at R4. These samples are not exhaustive checks of all possible saves, timings or input combinations.

## Scope of the arguments

- **Grid geometry.** Assume a valid cell (c,r) in {1,…,9} × {1,…,14} and the logical 504 × 784 surface. [The renderer](../src/render.ts) places its upper left at (56(c−1), 56(14−r)). Multiplication by 56 and reversing the row order are injective on these integers. The half-open 56-pixel squares tile the logical surface without intersection. A valid glyph and its inset fill stay within their square. This argument does not establish CSS scaling or GPU output. Opening and first-lock pixel samples check those separately.
- **View vs. commit.** For the draw operation on ordinary canonical state, the renderer reads grid entries, pose offsets, report rows and the cursor. Its drawing operations target the graphics object. Its pose helper enumerates offsets and reads the rack; neither it nor the draw function calls a tick, shop transaction, persistence API or RNG. Consequently repainting that view any number of times cannot itself grant a payout. This excludes application events such as loss of graphics context. See the [resolver argument](proofs/resolver.md) for the scoring boundary.
- **Single contact.** In [the input adapter](../src/client/controls.ts), a valid primary pointer on Drop records a pending contact; only repeatable controls issue presses on pointer-down. With no simultaneous keyboard activation or separate accessibility click, cancellation, lost capture or a release outside the recorded target takes the pending contact without calling Drop. A later pointer-up finds no contact. Compatibility clicks with a pointer identity or nonzero click count do not take the keyboard click path. This argument is about that contact, not a lock that might independently occur under gravity.
- **Foundry.** In [the editor](../src/client/shop.ts), choosing a buy starts with a null command. An occupied destination calls the preview with no command and disables Confirm. Cancel rebuilds from the input state. The sole commit site checks for a command and clears it before submitting. No editor preview mutates the wallet. The [core](../src/core/shop.ts) rechecks the transaction independently. This assumes a normally constructed editor for the current visit and no outside script changing the DOM.
- **Lesson arithmetic.** Six Iron, two Coal and one Glass yield 6×25 + 2×35 + 40 = 260. Two Coal each have two eligible neighbors (4×40 = 160); L2 adds 150. The Glass column has no block above. The remaining eight cells cannot fill a row. Hence one drop gives 570, not a second clear or a normal-run payout.

## Release gates still open

A scripted win establishes existence on one seed. It cannot establish fair difficulty, enjoyment, understanding, performance on actual hardware or retention. In particular, A2's last lock supplies the whole third Depth. The [E6 protocol](03-systems-math-economy.md) calls for frozen policies, 200 training attempts, 200 untouched held-out attempts and 200 paired sensitivity attempts. Neither A2 nor a stress trace is a substitute. No held-out block was used by these client checks. The device, human study and pilot gates in the [plan](../plan.md) remain open. Browser viewport tests do not measure physical phone performance.
