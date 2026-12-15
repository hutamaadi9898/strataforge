# Strataforge agent rules

Read [the plan](plan.md) and [contributor guide](CLAUDE.md) before changing behavior. These rules apply to humans and agents.

## Always be empirical

- Make a falsifiable claim before making a change. Record the baseline, the exact check and seed or input, the result, and the limit of what it proves. A test name, a review score, or a screenshot alone does not establish correctness. Mark anything you could not run as unverified.
- Turn every known fixed bug into a property test. Search the issue and commit history for fixes touching your scope; backfill and link any uncovered reproducer. For a new fix, pin the smallest failing input as a regression seed or fixture, then generate valid inputs and relevant boundaries to test the general property. Demonstrate that the pinned case fails before the fix and passes after. If automation is genuinely blocked, record the blocker without reporting the bug as covered.
- Find the implicit invariants of every changed boundary. Check the rule, state transitions, error paths, replay, and any assumption shared across layers. State each invariant with its domain and preconditions. Give a formal proof with explicit assumptions, or produce a reproducible counterexample and resolve it or narrow the claim. A bounded exhaustive check can prove only its stated finite domain. Property testing can find counterexamples; a passing run is not a universal proof. An unresolved high-impact invariant blocks sign-off.
- For a change to `src/` or `data/*.json`, add or update an `evidence/*.json` record that covers all affected behavior paths. Set `kind` to `"bug-fix"` if it fixes a bug. Link the changed property test and failing seed or fixture. For invariants, link a proof or runnable counterexample via `invariants[].artifact`. See [the evidence format](evidence/README.md). Run the tests themselves in addition to the lint.

## Encode constraints as checks

Inspired by [Cursor's no-comments skill](https://github.com/cursor/plugins/blob/main/pstack/skills/no-comments/SKILL.md). When a new source comment says “do not remove”, “must never”, or similar, encode the constraint as a type, runtime guard, test or CI check. Fix the underlying issue rather than suppressing TypeScript or lint. For constraints outside this codebase, document their source in the relevant evidence or design note; do not replace them with a vague warning.

The [CI lint](tools/lint-evidence.py) checks change coverage, evidence links and selected new source comment/suppression patterns. It cannot discover every bug or invariant, prove the linked artifact, or replace code review. Reviewers verify classification and the evidence itself.
