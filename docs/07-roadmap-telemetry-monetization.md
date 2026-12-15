# 07 · Release decisions, not a launch forecast

## Solo delivery

The developer owns implementation, release checks and rollback. A separate tester signs off the cold-start and phone flows; the product owner decides whether the evidence warrants another build. One person can cover development and product, not their own independent playtest. **Day 10 is a prototype checkpoint, not a public deadline.** Stop at the first failed exit.

| Exit | Evidence required | If it fails |
|---|---|---|
| Rules prototype | Reproduce the lesson, a follow-up, Press lift, shop, defeat and D3 win from fixtures; same-state forecast agrees with commit. | Resolve the first divergent step before presentation work. |
| Playable slice | Normal D1 → D2 Slag Press → D3 victory; keyboard and touch can finish, retry and skip shop. Complete the [balance protocol](03-systems-math-economy.md) and [technical checks](06-technical-architecture.md). | Cut decorative effects before essential controls or readability. Keep unproven quotas in testing. |
| Observed private test | [Twelve-person decision study](01-vision-positioning-ip.md) and [input gates](05-ux-ftue-gamefeel.md) pass. Archive counts, input split, build ID and failure examples, not identifying recordings. | Fix the missed decision or control; repeat with new testers. |
| Free web pilot | No open crash, invalid save, wrong score, input trap or inaccessible required action. Developer checks asset rights, support route, versioned static build, previous-build rollback and local-only play; tester repeats smoke suite on actual target phones. | Hold release. Revert to the previous tested build on regression; if none, disable entry. Preserve saves and version boundaries. |
| Optional measurement | Separate collector and consent tests below pass, including offline play, retries and deletion. Verify a deployed notice and processing settings before enabling. | Leave collection disabled. Report insufficient evidence, not a failed game. |

No pilot requires a portal SDK, telemetry backend, account, purchase, ad or tracking pixel. Normal runs only. Separate a stable **game build** from an optional **measurement campaign**. No Daily, Endless, share receipt or fourth Depth in this cut.

## Measurement contract

**Question:** do enough consenting sessions contain another start, meaningful play and a first-run encounter with the Press to justify testing more content? This does **not** measure unique people, day-two retention, organic reach or purchase intent.

**Consent:** collection off by default. Offer equally prominent Allow and Decline with purpose, fields, lifetime and withdrawal instructions in plain language. Ask before the first measured start, never mid-drop. Declining, failing to load the collector or losing the network cannot limit play. No analytics cookies, persistent analytics ID or cross-tab join. A new page needs a fresh choice. Include only confirmed production normal starts on the registered pilot build; isolate development, QA, bots, tutorial, continued saves and study traffic from this endpoint. No attempt to identify repeat people or fingerprint suspected bots.

**Session:** use a fresh random UUIDv4 held in memory for one eligible page session. Begin on the first new normal run, finish at page exit, 30 minutes without accepted interaction or 60 minutes of elapsed time, whichever comes first. If it expires during play, do not interrupt play or start measuring it again mid-run. No analytics until another explicit opt-in before a new run. Use the [event schema](../specs/telemetry-events.json) for every POST. No event on consent alone. Consent applies only to this measurement session and expires with it. Do not send an identifier to request consent. On withdrawal, stop the current collector before starting any other run.

| Event | When emitted | Counting rule |
|---|---|---|
| `run_started` | On successful entry to Depth 1, including a genuine retry. First run has index 1, increment once per later start. | Menu taps and “retry” impressions do not count. This event implies D1 entry. |
| `depth_entered` | Once when the new Depth 2 or 3 board takes control. | Clearing D1 but abandoning the shop is **not** D2 reach. |
| `pulse` | Every 15 active seconds, and best effort on hide or exit. | Use the maximum reported session active seconds, never add snapshots. |
| `run_ended` | On victory, top-out, quota exhaustion or explicit abandonment. | Missing ends stay in the denominator. Never manufacture a loss on disconnect. |

Map one local result to one `run_ended`: victory → `victory`, budget defeat → `quota`, failed spawn (including Hold) or Press overflow → `top_out`, confirmed exit from an unfinished run → `abandoned`. No event for a mere disconnect or practice. Do not feed these compressed labels back into the game or its replay.

Every event carries cumulative whole `activeSec` since session start. Count only visible, focused gameplay and Foundry time within 30 seconds of a deliberate accepted input. Pause, Inspect, practice, hidden tabs, results and menus add zero. Use elapsed time, never frames or auto-repeat. Carry fractions across intervals; floor only at emission. Include measured losses, short plays and unfinished attempts. A crashed tab may undercount time; report heartbeat loss rather than inferring an end.

**Ingestion:** same-origin HTTPS POST `/api/v2/telemetry`, one JSON object ≤1,024 bytes. Reject unregistered build, invalid schema, unknown fields, >60 requests/minute per session or >1,000 distinct events/session. Apply a separate campaign-wide cost cap and shut off on abuse. Before starting, set both a request ceiling and a daily spend ceiling. Test the stop switch with a disposable campaign: exceeding either limit returns a collection-disabled response and marks the affected cohort HOLD. Sequence numbers start at 1; deduplicate by (sessionId, seq). Identical retry is a no-op; conflicting payloads quarantine that session. At most one retry with the same event in memory; never persist or replay an offline backlog. Reorder by seq before evaluating, even when a pulse arrived first. Require the first start at index 1. Within a run accept Depth 2 then 3 at most once each, then victory only after entering Depth 3; losses or abandonment may end earlier. A new start requires the previous end and index +1. A trailing pulse may refer to the last ended run but cannot increase active time after its end. At 65 minutes from first accepted start, close the ordered stream; ignore later arrivals. Quarantine the entire session for a missing interior sequence number, regressing active time, illegal run or Depth transition, mixed build or payload conflict. A truncated tail is valid: start → pulse without an end counts; start → sequence 3 without 2 does not. Do not infer missing tail events. An orphan stream without a valid first start is not a candidate; discard it after 65 minutes from its first receipt.

**Minimization:** no board, seed, account, text input, URL, location, client timestamp or raw input. Strip request metadata from application storage and disable request-body/access logging for the collector; verify hosting-provider handling of network information separately. Do not promise anonymity. Restrict raw access to the named operator; delete rows and quarantine records after 30 days, retaining aggregate counts only. Withdrawal stops events, clears unsent events and requests deletion of that session on the same origin; display whether it succeeded. Proposed pilot policy: after opt-in, generate a separate random 256-bit deletion token in memory. Send only its SHA-256 digest as a nonlogged `Deletion-Proof` header on each event. Bind the digest on first receipt; reject mismatched proofs without replacing it. Keep the raw token off URLs, event payloads, logs and disk. Losing the first response does not lose the token: retry the identical event at most once, never block play. If secure randomness or hashing is unavailable, leave measurement off.

On withdrawal, send the session ID and raw token only in the body of same-origin HTTPS DELETE `/api/v2/telemetry`. Keep this route active when ingestion stops, with a separate rate budget and body logging disabled. Check the proof, erase matching records and reject late events under the same proof. Handle DELETE arriving before the first POST by suppressing that ID/proof pair too. Keep only a suppression digest of the pair through intake plus the 65-minute drain, then purge it. If deletion cannot be confirmed, explain the 30-day expiry. The in-memory key is unavailable after the page closes; disclose this limit before consent. Freeze once, only after the full 21-day intake plus 65-minute drain. Recompute unfrozen metrics without withdrawn rows. Proposed retention policy: retain one whole-campaign summary only, never IDs, per-session values, time slices or cross-tabs. Suppress small counts (1–9) and any totals revealing them by subtraction; if fewer than ten sessions remain, retain only HOLD. A later withdrawal removes any remaining raw data, not the frozen aggregate. Disclose these limits before consent. Verify expiry and withdrawal against a disposable test campaign; do not ship collection where applicable permissions remain unresolved.

## One predeclared decision per build

Before recruitment, freeze the build and the pilot start (UTC). Use the **first 500 eligible sessions** whose first accepted start falls in the next 21 days, ordered by server receipt time with session ID as tie-breaker. Allow each 65 minutes from first receipt to mature. Exclude known nonpilot traffic by campaign routing, then report total candidate starts, quarantines, removals, incomplete runs and the final sample. Never combine builds. No threshold shopping or interim go decision.

1. **HOLD** if fewer than 500 eligible sessions mature, collector integrity or consent is in doubt, or >2% of candidate sessions are quarantined. Include a one-event start with zero seconds unless it actually violates a rule. For the quarantine fraction use distinct candidate IDs with a first start before quarantine, after withdrawals. An empty denominator is HOLD. Use all such IDs in the frozen intake window, even when more than 500 qualify. Resolve quality problems before collecting a new cohort.
2. For the frozen 500, let **M** be the median per-session maximum `activeSec` (average positions 250 and 251 in ascending order); **R** the fraction with an actual `run_started` at index 2; **D** the fraction with `depth_entered` at depth 2 on run 1. Every denominator is 500. Use unrounded values. Report counts, sample dates and limitations, not just percentages.
3. **STOP** if M < 240 seconds **and** R < 0.25. Freeze expansion and archive the findings. **GO** only if M ≥ 480 seconds **and** R ≥ 0.40 **and** D ≥ 0.30. Authorize one more content experiment, not a commercial launch. **TUNE** for every other valid outcome: low D → examine lesson, quotas and Foundry exits; low R → test the loss explanation; low M alone → check whether good players simply finish quickly. Change one variable and rerun on a new build.

| Mature sample | M (s) | Run 2 starts | Run 1 D2 entries | Decision |
|---:|---:|---:|---:|---|
| 499 | 600 | 300 | 300 | HOLD |
| 500 | 239 | 124 | 200 | STOP |
| 500 | 240 | 124 | 200 | TUNE |
| 500 | 480 | 200 | 150 | GO |
| 500 | 540 | 150 | 200 | TUNE |
| 500 | 600 | 220 | 149 | TUNE |

These are proposed risk thresholds, not industry benchmarks. At the GO boundary a single session can flip a decision. Repeat on an independent cohort before spending heavily.

## What follows a GO

Start with a fourth-Depth prototype and a side-by-side test of whether new pressure changes builds. Keep the three-Depth demo playable. For a portal, verify current terms, integration cost, permitted analytics and expected **net** contribution before committing. For a paid edition, use a separately approved, clearly priced concept test and record qualified intent separately from real purchases. The original US$6.99–9.99 range is a hypothesis. Do not infer revenue or storefront acceptance from playtime. Eight Depths, additional bosses and expanded content remain options; no release dates, automatic outreach or funded commitments.
