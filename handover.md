# Strataforge · Handover

## Current checkpoint

**Deliverable:** revised PRD, data and implementation contracts. See the [review record](docs/00-hillclimbing-audit-log.md) for document-level findings. No gameplay milestone is signed off.

**Next task:** [Phase 0](plan.md#phase-0). In an implementation branch, prove a clean installation and a visible test scene on the proposed toolchain. Attach the lockfile, environment details, test log and screenshot to the build record. If the chosen rendering path fails, document the smallest working alternative before building the game around it.

**Keep fixed:** three playable Depths, Slag Press at Depth 2, standard finale at Depth 3. Treat later encounters as future designs. Do not use a later Depth as a dependency of a slice acceptance test.

**Open evidence:** forecast/lock parity, achievable quotas, first-use comprehension, mobile usability and performance, and real return behavior. A written example, bot result and human observation support different claims. Record them separately. Tag each result as calculation, simulation, browser test, device test or player study. A failed or missing check keeps its original status when a different evidence type passes.

## Entry template

Append one entry per verified change, newest first. Use “not run” where evidence is absent. Do not paste player logs, credentials or identifiers into a public record.

| Field | Record |
| --- | --- |
| Date, owner, revision | UTC date, responsible role, commit and rules/data version |
| Scope | Plan ID, requirement affected, previous and proposed behavior |
| Reproduction | Command or steps; test environment; synthetic seed and input sequence where relevant |
| Evidence | Expected and observed outputs, pass/fail counts, artifact link and limits of the check |
| Decision | Keep, revert or block; reason; affected saves, replays and comparisons across builds |
| Remaining risk | Severity, owner, first failing step and condition to unblock |
| Next action | One testable step and its expected result |
