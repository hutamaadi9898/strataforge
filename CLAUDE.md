# Strataforge · Contributor guide

The repository-wide empirical rules are in [AGENTS.md](AGENTS.md). This guide applies to human and automated contributors. Start with [the current handover](handover.md), the relevant [plan item](plan.md) and the linked requirements. This is a specification kit. A documentation task does not authorize building, deploying or contacting a distribution partner.

## Ownership and review

- **Product owner:** approves scope and resolves conflicts between intended play and testable rules.
- **Engineer:** owns deterministic behavior, data validation, build evidence and reversibility.
- **Reviewer:** challenges a specific candidate against the source and records counterexamples. A solo developer can cover multiple roles, but must label self-review honestly.
- The requested audit configuration is GPT-6.3 Astra at high effort. A Markdown file cannot select a runtime model. Report the configuration actually used. Separate revision authors from judges, preserve the rubric and distinguish proposed edits from accepted ones. For each comparison, identify the incumbent and candidate, record the check and both scores, and keep the old version on a tie or regression. An edit that cannot be applied is not a tested revision.

## Implementation boundaries

1. Keep game rules in pure TypeScript. No renderer, DOM, storage, network, audio, system clock or unseeded entropy in the simulation. Rendering and telemetry must not advance game randomness.
2. Load the canonical data through a validated boundary. Reject duplicate IDs, unknown references and invalid coordinates before creating a run. Do not keep a second hand-maintained catalog. If the build generates a runtime subset, regenerate it twice from the same inputs and compare the resulting values. Fail the build on stale generated data or an enabled ID absent from the approved subset.
3. Reuse the authoritative resolver for prediction and commitment. A forecast must not mutate the live board, counters, draw order or random state. Compare pre/post state and the eventual outcome on fixed fixtures.
4. Keep progression, score, socket restrictions, safety limits and shop eligibility in the documented rules. No view-only exceptions or silent substitutions for unresolved behavior.
5. Treat a rules or content change as a compatibility decision. Record whether earlier saves can resume and whether results remain comparable. Test incompatible input explicitly.

## Evidence before sign-off

For a rule change, capture the smallest failing fixture first. Include a normal case, a boundary case and a rejected action. For a UI change, attach a visual check and an input trace for keyboard, pointer and touch. For a release decision, include the observed cohort and exclusions rather than a target alone.

Run the relevant checks in [the plan](plan.md) and record outcomes in [the handover](handover.md). A dependency installation, a clean type-check or a high review score alone cannot close a gameplay item. If a check cannot run, leave the item open and name the missing prerequisite.

Keep test artifacts reproducible and public-safe. Exclude raw participant data, local machine paths, secrets, private review transcripts and unlicensed artwork. A mockup is not a gameplay screenshot.
