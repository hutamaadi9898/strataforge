# Browser regressions during first-playable integration

The preceding checkout, `a1292b8`, contained no playable code. The baseline below is the uncommitted pre-fix client (production asset `index-B6xgi9h4.js`), not a historical release. Reproduce the fixed cases with `npm run build && npm run test:browser`; see [the browser suite](../../tests/browser/playable.spec.ts). All samples here use Chromium, not physical phones.

### One touch, one activation

On a fresh browser context at 390×844 with touch enabled and `?renderer=canvas`, enter seed 17190, tap Try a clear, then tap the center of Drop. **Before:** the compatibility click could hit the freshly revealed Start run button, taking the player straight to Depth 1. The test failed waiting for `#lesson-start`; the player never got to read the 570 breakdown. **After:** the practice screen remains at 570 Heat, 0 Scrap, no stored run, awaiting a separate Start run. The parameterized touch cases repeat this input at 320×568, 390×844 and 568×320, then verify cancellation, a board tap, pause/resume and a single lock.

Assume one primary pointer, with at most one compatibility click of positive detail following release and before a fresh pointer-down. At document capture the pointer-down resets suppression. The accepted control press arms suppression before the target may change. The release takes the pending contact once and completes practice. Clearing gameplay latches does not clear suppression. The compatibility click is canceled at document capture, before either the new button or a delegated click handler can activate. The next pointer-down resets suppression, so it can deliberately press Start run. A keyboard click of zero detail is outside this suppression path. This argument does not cover an interleaved second pointer or arbitrary synthetic events.

### Multiplier versus scaled numerator

Free 17190, commands `LLL!!RRR!RR!WWLL!` (L/R step horizontally, W rotates clockwise, ! hard drops). **Before:** the fifth lock showed `× 57900/40 = 1447 Heat` beside a raw 965. This applied raw Heat twice in the explanation, though the core score and balance were correct. **After:** the payout shows `× 1.5 = 1447 Heat` and 35 Scrap. The A1–A2 browser case checks this label before purchases.

For a canonical step let H = base + reactions + flat. Its stored numerator is H times an integer multiplier numerator M; the denominator D is positive. If H > 0, dividing by H×D recovers M/D, not H×M/D. If H = 0 the displayed neutral factor leaves the total zero without division by zero. Displayed integral Heat is the authoritative floor from the core, never recomputed from decimal text. Here H = 535 + 280 + 150 = 965 and floor(965 × 1.5) = 1447.

### Keep Drop on screen

Start a fresh seeded run after the lesson at 1280×720, default zoom. **Before:** only 0.73828125 of Drop was in the viewport. **After:** the height budget reserves more room for the status, forecast and buttons; a local Canvas sample measured y=665 through 709 (44 px). The keyboard cases require ≥99% visibility on both renderer selections. The touch cases check board, forecast and Drop along with a 44×44 minimum Drop target. These are bounded counterexamples and layout samples, not a proof about arbitrary fonts, insets, zoom levels or devices.
