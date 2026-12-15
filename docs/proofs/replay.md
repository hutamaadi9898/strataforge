# Local checkpoint contract (P1.2, P2.2)

Baseline a1292b8 supplies the v2 types and acceptance examples, but no replay implementation.
Claim: on the same rules and catalog, a decoded run has exactly the state produced by its
accepted command stream; a changed board, wallet, or incompatible file cannot be resumed
solely because it carries a plausible digest. Check with
`npm test -- tests/replay.property.test.ts` using Free 17190 and the edited inputs in D5.

## Assumptions

Rules.start, tick and transact are deterministic and legal on their output states,
including rejection of inapplicable actions. Their states and accepted actions are finite
plain JSON with safe integer coordinates, counters and timers, and ASCII object keys.
The digest callback is SHA-256 on the UTF-8 input bytes. The browser exposes standard
synchronous Web Storage with atomic single-key writes and no concurrently writing tab.
The initial state and transitions here are scored Free games, not injected lessons.

## Reconstruction proof

At tick zero the verifier holds only start(seed). Before iterating, bound the payload
bytes, command count, endTick and every encoded input, require the exact compatible
identity, and order the log by positive sequence and nondecreasing tick. By induction,
assume the verifier has replayed a prefix and holds its authoritative state at tick t.
Only two operations can extend this prefix:

1. If play is active and t is below endTick, pass the entire consecutive block of
   play actions for t+1 (possibly empty) to tick. The returned accepted sequence must
   match exactly. A suppressed command, including input after a replacement barrier,
   rejects the file. By determinism the new state equals live play at t+1.
2. A shop action at t requires Foundry at t and exactly one matching accepted command.
   By the same argument it gives the unique post-transaction state, still at t.
   A rejected purchase cannot silently disappear or be charged twice.

Every iteration advances time or consumes a transaction. A terminal state cannot idle;
a transaction cannot advance time. No remaining action may precede its required phase
or be left unconsumed. Thus a successful fold terminates at endTick with the unique
live state, in at most endTick + actionCount transitions. A sparse replay also executes
gravity-only locks. No simulation step reads a stored snapshot.

The verifier checks the digest of this reconstruction. For a save it additionally
checks structural equality of every reconstructed field, ordered array element and
object key set against the supplied snapshot, starting from the trusted, bounded
shape. This implies equal canonical bytes and therefore the same snapshot digest,
independent of JSON key insertion order. The caller receives the reconstruction,
not the supplied snapshot. Reachability by the rules subsumes separate grid size,
queue, occupancy, phase, timer and palette checks. This is consistency checking,
not authorization: editing both history and state into a different legal run is possible.

## Persistence proof

Serialization, hashing and setItem finish in the same JavaScript call, without await,
timers, deferred queues or callbacks to game code. By run-to-completion on one
event loop, a purchase checkpoint invoked after a settlement checkpoint is written
later, not before a delayed settlement write. On a failed setItem the old value stays
intact under the atomic-write assumption. The loader does not write. The adapter
blocks automatic writes after a malformed or incompatible load until explicit clear.
Missing storage, denied reads, quota exceptions and limit violations return a status;
the caller still owns its in-memory game. This argument does not cover storage loss,
concurrent tabs, frame-time budgets, asynchronous storage APIs or dishonest clients.

The fixed trace is evidence for one reachable victory, not a distribution of
difficulty, human comprehension, or a device-level performance result.

## Recorded checks (2026-12-15)

- Node 24.24.0, Vitest 5.1.2: all 13 replay cases passed. Each of the 87 command
  prefixes, including the empty run, was separately serialized and reconstructed.
  [The 86-command replay](../../tests/fixtures/seed-17190.json) identifies the rules,
  catalogs and final digest. [Checkpoints](../../tests/fixtures/seed-17190-locks.json)
  include every lock report and every Foundry transaction (31 state digests).
  The archive checks for regressions; the independent hand expectations come from
  [A1–A3](../../specs/verification-fixtures.md), not the archive itself.
- Headless Chromium 158.0.8127.0 via Playwright: in an isolated page, inject a Vite
  ES2022 IIFE library build of `src/client/persistence.ts`, then call its
  `verifyReplay` with the fixture text. Observed the same tick 81, 86 commands,
  victory, 12,460 run Heat, 49 Scrap and final state hash
  `7c8bff9327437c6a4221153bd919005fcf5a6fcbd44f68362531d5049562f884`.
  This is the browser replay kernel, not an end-to-end presentation test.
- Mutation control: in a disposable in-memory Node loader change only the step Heat
  to `1 + Math.floor(numerator / denominator)` in `src/core/resolve.ts`. A1 first
  differs at tick 17 (1,448 instead of 1,447). A2 incorrectly settles Depth 2 at
  tick 41 with 2,800 instead of 2,797. The verifier rejects the original log as
  `unreachable tick` when the next command attempts play at the Foundry. The
  unmodified source passes. No mutated build or generated player record is shipped.
