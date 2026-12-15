import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

LINT = Path(__file__).with_name("lint-evidence.py").resolve()


class EvidenceLintTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.dir = Path(self.temp.name)
        self.git("init", "-q")
        self.git("config", "user.name", "Test")
        self.git("config", "user.email", "test@example.invalid")
        self.write("README.md", "test repository\n")
        self.base = self.commit()

    def git(self, *args):
        return subprocess.check_output(["git", *args], cwd=self.dir, text=True).strip()

    def write(self, name, contents):
        path = self.dir / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(contents, encoding="utf-8")

    def commit(self):
        self.git("add", "-A")
        self.git("commit", "-qm", "Fixture")
        return self.git("rev-parse", "HEAD")

    def lint(self, base=None):
        head = self.commit()
        return subprocess.run(
            [sys.executable, str(LINT), base or self.base, head],
            cwd=self.dir,
            capture_output=True,
            text=True,
        )

    def evidence(self, *, kind="change", artifact="docs/proof.md", test=None, method="proof"):
        value = {
            "kind": kind,
            "claim": "A fixed seed does not change when forecast",
            "paths": ["src/forecast.ts"],
            "invariants": [
                {"statement": "Forecast is read-only", "method": method, "artifact": artifact}
            ],
        }
        if test:
            value.update(propertyTest=test, reproducer="seed 42")
        self.write("evidence/forecast.json", json.dumps(value))
        self.write("docs/proof.md", "illustrative evidence artifact\n")

    def test_documentation_only(self):
        self.write("README.md", "new docs\n")
        self.assertEqual(self.lint().returncode, 0)

    def test_catalog_change_without_evidence_fails(self):
        self.write("data/molds.json", "{}\n")
        result = self.lint()
        self.assertEqual(result.returncode, 1)
        self.assertIn("data/molds.json: missing", result.stderr)

    def test_behavior_with_an_invariant_passes(self):
        self.write("src/forecast.ts", "export const forecast = 1\n")
        self.evidence()
        self.assertEqual(self.lint().returncode, 0)

    def test_bug_fix_requires_changed_property_test(self):
        self.write("tests/forecast.property.test.ts", "export const property = 1\n")
        base = self.commit()
        self.write("src/forecast.ts", "export const forecast = 1\n")
        self.evidence(kind="bug-fix", test="tests/forecast.property.test.ts")
        self.assertIn("must add or update", self.lint(base).stderr)
        self.write("tests/forecast.property.test.ts", "export const property = 2\n")
        self.assertEqual(self.lint(base).returncode, 0)

    def test_counterexample_artifact_passes(self):
        self.write("src/forecast.ts", "export const forecast = 1\n")
        self.evidence(method="counterexample")
        self.assertEqual(self.lint().returncode, 0)

    def test_missing_or_escaping_artifact_fails(self):
        self.write("src/forecast.ts", "export const forecast = 1\n")
        self.evidence(artifact="../proof.md")
        self.assertIn("linked proof or counterexample", self.lint().stderr)

    def test_constraint_and_suppression_fail(self):
        self.write("src/forecast.ts", "// Do not remove this\n// @ts-ignore\nexport const forecast = 1\n")
        self.evidence()
        result = self.lint()
        self.assertEqual(result.returncode, 1)
        self.assertIn("src/forecast.ts:1:", result.stderr)
        self.assertIn("src/forecast.ts:2:", result.stderr)

    def test_existing_comment_is_not_retroactively_blocked(self):
        self.write("src/forecast.ts", "// Do not remove this\nexport const forecast = 1\n")
        base = self.commit()
        self.write("src/forecast.ts", "// Do not remove this\nexport const forecast = 2\n")
        self.evidence()
        self.assertEqual(self.lint(base).returncode, 0)
