# 05 · From first lock to another run

## What stays on screen

**Top:** Depth, Heat / target, locks left (18 before play), current Scrap. **Center:** every cell of the 9×14 board, side rails labeled L2/R4/L6/R8/L10/R12, active piece, outlined landing, powered sockets with a bolt icon. **Below:** dedicated forecast strip, Hold contents, next Mold, Vent availability and controls. In Depth 2, reserve a line for the next Press, e.g. “After lock 6: lift one row · gaps 2, 8.” Update to lock 12 and gaps 3, 7, then “Press spent.” No lift after a winning lock.

**Forecast means “if you Drop now,” not a placement recommendation.** When the [hard-drop inputs](06-technical-architecture.md) change, derive a legal hard drop from a copy of the current state using the [same resolver](02-core-mechanics-loop.md). Show landing, initial rows, any single follow-up, triggered socket IDs, exact added Heat and lock-earned Scrap apart from end-of-Depth payout. Flag terminal risk and the Press if due. Draw the initial row bracket on the board; describe the follow-up in the strip rather than superimposing future rows. Keep a matching preview visible across ordinary redraws and timer-only ticks. When the key changes, hide obsolete numbers and show “Updating” until the matching report arrives. Ignore late replies for other keys. A 4 ms forecast spanning four idle ticks must appear on the next render; a move during that delay must suppress the old result. Never pause the clock or delay Drop to wait for a forecast. Inspect opens the itemized step breakdown and highlights affected cells without changing timers, state or random draws. Compare preview to committed result for the *same* input state; do not compare across a timed descent, Hold or Vent.

## A guaranteed first payoff

On first visit offer **Try a clear** and **Start run**; returning players get **Start run** and **Practice**. Explain “Reach the Heat target in 18 locks.” Practice uses an isolated fixture with time stopped, only **Drop** and **Skip** enabled as play actions. No real bag, RNG, lock budget, save, achievements or measured run. Coordinates are one-based, bottom up.

| Row | C1 | C2 | C3 | C4 | C5 | C6 | C7 | C8 | C9 |
|---|---|---|---|---|---|---|---|---|---|
| 2 | Iron | Coal | Iron | · | · | · | Iron | Coal | Iron |
| 1 | Iron | Iron | Iron | Iron | · | Iron | Iron | Iron | Iron |

Rows 3–14 empty. Mount only Spark Plug at L2. Center the horizontal Short Rod (`bar_3`: Iron, Glass, Iron) over C4–6. Cue: **“Drop to fire the Row 2 plug.”** It rests on C4 and C6; C5 stays empty on Row 1. One clear yields 6×25 + 2×35 + 40 = 260 base, 4×40 = 160 ignition and 150 Plug: **570 Heat, 0 Scrap, no follow-up.** Glass has nothing above it. Keep the breakdown visible until **Start run**. Skip starts a fresh run directly. In either path assert the normal opening state: empty board, L2 starter, 18 locks and 0 Heat; identical first draw for an identical seed. Release the activating input before accepting a gameplay command.

## Input contract

| Action | Keyboard in focused playfield | Mouse and touch |
|---|---|---|
| Move left / right | Left / Right or A / D | Hold ◀ / ▶ or tap once |
| Rotate clockwise / counterclockwise | X or Up / Z | Separate labeled rotate buttons |
| Soft descent | Hold Down or S | Hold Down button |
| Hard drop and lock | Space | Dedicated **Drop** button |
| Hold / Vent | C / V | Tray / Vent |
| Inspect / Pause | I / Escape | Inspect / Pause |

Timing, movement limits, hold legality and Vent effects come from [02](02-core-mechanics-loop.md). Never require a gesture, hover, long press or right click. No board tap locks a piece. In Inspect, small cells are visual only. Provide separate row and column controls with targets at least 44×44 CSS px. Arrow keys move the inspection cursor one cell at a time without moving the piece. The text view identifies the selected coordinate and contents. Permit direct cell selection only in Inspect when each visible target measures at least 44×44 CSS px without overlap, including in a zoomed view. Verify that all 126 cells are reachable without zoom or direct taps. In live play an accidental tap anywhere on the board does nothing. Use one primary pointer: capture held input on press; release on up, cancellation, loss of capture, focus loss or pause. Commit single actions only on release over the same control. Ignore extra pointers, browser key-repeat and synthetic duplicate click events. Clear input latches on every scene transition. Announce why unavailable controls are disabled. A held Drop cannot lock the next piece. Bind each pending activation to the current draw instance. If an automatic lock, successful Hold or pause intervenes before release, discard it. Require a fresh press for the new draw.

**Safe pause:** Inspect stops descent and lock time, with keyboard-navigable cell, socket, rack and boss details. Pause, page hidden, focus loss or a timing interruption also stops play and releases input. Removing one cause never cancels another. On return require an explicit Resume with all blocking conditions cleared. Never catch up hidden time. While paused, no moves, Vent or Hold can leak through. Treat the playfield and dedicated gameplay buttons as one focus region. Internal transfers (including pointer focus on ◀) neither pause nor clear a captured hold. Tab moves focus without activating a button. Leaving this region pauses play; refocusing alone never resumes it. Space/Enter activate a focused button only. Escape closes the foremost dialog back to Pause. Restore focus to the invoking control or playfield, with a visible ring.

## Between locks and Depths

1. **Lock:** show “+Heat” and separate mineral and socket contributions. On two or more simultaneous rows use a 45 ms visual emphasis; a fired socket supersedes it with 85 ms, never both on one step. Distinguish initial clear and follow-up by two tones plus text. These are presentation durations, never extra simulation time. No full-screen flashes. With reduced motion use instant outlines and the same score text. Muted play carries all information.
2. **Payout:** show base, unused locks, overburn, unused Vent and interest as separate lines with the new balance. Allow immediate Continue; never sell or spend automatically.
3. **Foundry:** show the next threat before shopping. Select a Conduit, then a socket, with a preview of both affected slots. Explain free moves and swaps. Distinguish **Buy and bolt** (vacant mounts only) from **Move** (occupied destination swaps). Label Gravity Well “Any follow-up” rather than implying that its row must clear. Show resulting balance before confirming an offer. Vials preview one or two cells on one template; cancel without charge. An invalid purchase leaves all state unchanged and explains why. **Next Depth** always works without buying; no drag required.
4. **Result:** report victory or the specific loss cause, Depth reached, Heat versus quota, last drop breakdown, and locks remaining. Separate **New run** and **Menu**. No timed redirect or preselected purchase. A retry starts from the normal opening state, not the previous build.

## Accessibility and acceptance

- Pair every material with a persistent distinctive glyph from [04](04-content-bible.md); show active, inactive and triggered states by shape and label. Provide a text board by row and column in Inspect, a polite summary on lock, explicit button names and non-audio alternatives. The Inspect grid reads from Row 14 down to 1, left to right; each coordinate distinguishes empty, settled, active and projected occupancy. Announce the forecast once on entry and permit replay on demand. Avoid announcing each gravity tick. Include mute and reduced-motion controls before practice; default to the device motion preference and enable audio only by user action.
- Minimum targets 44×44 CSS px; text contrast ≥4.5:1, key boundaries and focus ≥3:1. At 320×568 and 390×844 keep the board, forecast and Drop visible with a two-row button bank. At 568×320 use side controls, not a clipped portrait board. Place secondary details in a scrollable paused panel. At 320×568, budget 68 px for status, 308 px for 14 rows at 22 px, 48 px for forecast and 104 px for two rows of five controls. At 568×320, use a 252 px-high well between two control banks. Scale the well first to absorb insets; preserve target sizes and offer a paused rotate/resize prompt if the fit test fails. Respect safe areas. Check keyboard-only at 1280×720 and 200% zoom; no focus clipping or accidental drop when using Tab.
- Verify first practice Drop, skip, repeat, hold rejection, Vent, pointer cancellation, focus loss during Inspect, forced pause on interruption, re-bolt, vial cancel, skip shop, defeat, retry and victory on touch and keyboard. Verify Pause resumes with exactly the prior lock time and no extra input. Check the lesson with mute, no color and reduced motion. Capture actual phone results separately from emulation.
- In the [12-player test](01-vision-positioning-ip.md), time from practice ready to successful Drop. Require ≥10/12 within 30 seconds, ≥5/6 per input group, then ≥10/12 to move, rotate and intentionally hard drop in normal play without a prompt. Count an unintended hard drop as a failure for that task. Record the exact missed control, fix it and repeat before expanding.
