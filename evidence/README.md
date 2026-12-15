# Change evidence

For a behavior change under `src/` or a top-level `data/*.json` catalog, add or update one or more JSON records directly in this directory. Cover every changed behavior path, including a deleted path when relevant. Use an artifact path relative to the repository. Place property tests under `tests/` or in standard `*.test.*` / `*.spec.*` files and check the artifact in.

Example shape (replace all illustrative paths and claims):

```json
{
  "kind": "bug-fix",
  "claim": "Forecast never mutates the live bag",
  "paths": ["src/core/forecast.ts"],
  "propertyTest": "tests/forecast.property.test.ts",
  "reproducer": "seed 42; empty tray; preview twice before the first lock",
  "invariants": [
    {
      "statement": "A forecast performs no writes to the caller's state",
      "method": "proof",
      "artifact": "docs/proofs/forecast-isolation.md"
    }
  ]
}
```

Use `"change"` for non-fix changes. For a counterexample, set `method` to `"counterexample"` and link the preserved failing case or executable trace. State in the artifact whether the counterexample was fixed, the invariant was narrowed, or the assumption remains open. A proof must state scope and assumptions; a test passing finitely many examples is not an unbounded proof.

Run `python3 tools/lint-evidence.py BASE HEAD` from the root and run the referenced game checks separately. On pull requests, use the merge base with the target branch as BASE. Do not misclassify a bug fix as a feature merely to skip the property test.
