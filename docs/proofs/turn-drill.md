# Practice, checkpoint ownership and the Row 2 drill

**Scope.** The browser client on the three-Depth slice, with validated catalog and normal DOM behavior. Practice is optional. The original Try a clear is still one Drop; Start run remains available immediately. Try a turn resets the fixture, puts a vertical Short Rod at column 2 and asks for a horizontal Row 2 clear. Only this second drill adds move and rotate. No player study or physical device result is implied.

## Checkpoint and seed isolation

Assume the current menu has observed a valid, resumable save, and no other writer changes the key. The ready save's phase is either crucible or Foundry. In either case both exit buttons share leaveLesson; that function asks for confirmation and returns before start on refusal. Practice and the optional drill cannot make the client live. Their only actions are pure piece transformations, a hard drop on disposable state, presentation updates, returning to the menu (a read), or leaving via the guarded function. The frame loop and pause handler both reject non-live modes. By induction on actions, any number of attempts, including a failed clear, followed by Cancel has no write. This argument does not protect against concurrent writers; checkpoint ownership checks are separate.

On permitted exit start replaces state with rules.start(seed), clears actions and the last report, then saves and runs. The lesson neither changes seed nor consumes live actions. Thus for any fixed valid selected seed the new initial state is independent of the number of practice actions. This is equality at start, not after live time elapses.

## Forecast and placement

The drill wraps the core's rotate and sidestep with no elapsed time. Drop still calls rules.tick with hard, just as forecast does. The score determines feedback; only a report firing L2 advances to the success screen. Starting vertically at (2,10), three Right inputs put Iron in the Row 1 gap at column 5. This pays 9 × 25 = 225 without L2; the attempt resets instead of crediting the score to a run. Rotate then Right twice puts the horizontal rod across columns 4–6 on Row 2, worth 260 + 160 + 150 = 570. Each successful drill has the original practice board and reward. A failed attempt never accumulates across retries.

The labels use the real report, not a second scoring algorithm. A lone triggered mount gets its installed name in the short forecast; Inspect contains the socket IDs, full arithmetic, and an additive Rhythm amount when present. Consecutive row ranges use a dash only for sorted, gapless rows. The real Spark Plug position determines the progress cue after a non-scoring lock. The final stack height counts the last nonempty row, not the number of occupied rows.

## Reproduction and design decisions

Run `npm run build`, then `npx playwright test --project=chromium onboarding.spec.ts`. The case with 17190 builds a legal save at the Foundry via the ordinary resolver and serializer, not a hand-edited snapshot. The early real-time keyboard setup was rejected: one slow run missed the payout before the regression was exercised. Using a fixed command tick per action removes that setup dependency. Browser exits still use real buttons and native confirmation dialogs. The original full keyboard scenario remains covered separately.

| Candidate versus incumbent | Observation and decision |
| --- | --- |
| Guard both resumable phases and deduplicate Inspect | Baseline ad3503f failed both pinned checks. First revision passed both. Keep. |
| Optional second drill versus Drop-only | All four keyboard, pointer and touch paths produced 225 then 570 and an identical clean seed. Keep the drill optional; do not require it before Start run. |
| Named projection and secondary Scrap amount versus raw socket ID or hidden zero | First short forecast omitted zero Scrap. Restore the exact number in its own span and require both the name and Scrap on a scoring landing. |

Browser coverage uses 1280×720 keyboard, 320×568 pointer, 390×844 and 568×320 emulated touch. Each device route records the turn prompt, aligned projection and fresh run. These comparisons are author checks, not independent judge scores, proof of player comprehension, or separate reviews per device.

A subsequent screenshot exposed a test race: a long frame caused the real safety pause to replace the persisted tick-zero state with a valid tick-361 save. The property now records the first successful write and compares that exact serialized snapshot with a direct fresh start. It does not disable pauses or compare unequal elapsed times.

Retry and Restart pass the loaded run's version (absent on classic states, mapped to slice-1). New random and explicit fresh starts choose slice-2. For slice-2 Depth 3, the first scoring drop only arms Rhythm. The live amount comes from rhythmFor(state) and the paid bonus comes from the authoritative drop report. Classic states never display that hint. The shop and scoring tests, rather than these D1 onboarding traces, cover the D3 economic rule.

## Post-review correction

For all reports produced by the current resolver using a positive denominator and nonnegative integer numerator, heat is the floor of their quotient. The step receipt uses equality only when the remainder is zero, otherwise an arrow and “rounded down”. Thus the full clear in the 17190 fixture shows 965 × 1.5 → 1447 Heat (rounded down), not a false equality. Reproduce with the final test in `tests/browser/onboarding.spec.ts` using the replay clock. The incumbent failed its setup, current-board, next-score and fractional receipt checks; the revision passed.

At a live non-clearing landing, no scoring steps means zero Heat and Scrap under both rulesets, including Rhythm (only positive base qualifies). The visible heading describes a setup or defeat, while the exact zero amounts remain accessible and Inspect prints them. Nonzero forecasts distinguish “Next drop” from “Board now” or “Last drop”. The drill keeps explicit zeros for teaching. The rail uses symbols, while Inspect's text-only list names each socket and effect (input witness I11).
