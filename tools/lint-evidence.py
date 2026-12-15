import argparse
import json
import re
import subprocess
import sys
from pathlib import PurePosixPath

BEHAVIOR = re.compile(r"(?:src/.+\.(?:[cm]?[jt]sx?|json)|data/[^/]+\.json)$")
SOURCE = re.compile(r"src/.+\.[cm]?[jt]sx?$")
RECORD = re.compile(r"evidence/[^/]+\.json$")
TEST = re.compile(r"(?:^tests/|[.](?:test|spec)\.)")
COMMENT = re.compile(r"^\s*(?://+|/\*+|\*)")
RULE = re.compile(
    r"\b(?:do not (?:remove|change|edit)|must never|talk to .+ before changing|"
    r"eslint-disable(?:-next-line|-line)?|biome-ignore|ts-(?:ignore|nocheck|expect-error))\b",
    re.IGNORECASE,
)


def git(*args):
    return subprocess.check_output(["git", *args]).decode("utf-8", errors="replace")


def valid_path(value):
    return (
        isinstance(value, str)
        and bool(value)
        and PurePosixPath(value).as_posix() == value
        and not value.startswith("/")
        and not any(part in {"..", "."} for part in PurePosixPath(value).parts)
        and not any(char in value for char in ("\0", "\n", "\r", "\\"))
    )


def present(value):
    return isinstance(value, str) and bool(value.strip())


def check(base, head):
    names = set(git("diff", "--name-only", "-z", "--no-renames", base, head, "--").split("\0"))
    files = set(git("ls-tree", "-r", "--name-only", "-z", head).split("\0"))
    affected = {name for name in names if BEHAVIOR.fullmatch(name)}
    covered = set()
    errors = []
    for path in sorted(name for name in names if RECORD.fullmatch(name) and name in files):
        try:
            entry = json.loads(git("show", f"{head}:{path}"))
            if not isinstance(entry, dict):
                raise ValueError("expected an object")
            if entry.get("kind") not in ("change", "bug-fix") or not present(entry.get("claim")):
                raise ValueError("expected kind and a falsifiable claim")
            scope = entry.get("paths")
            if not isinstance(scope, list) or not scope or not all(
                valid_path(p) and BEHAVIOR.fullmatch(p) for p in scope
            ):
                raise ValueError("expected repository-relative behavior paths")
            if entry["kind"] == "bug-fix":
                test = entry.get("propertyTest")
                if not valid_path(test) or not TEST.search(test) or test not in files or test not in names:
                    raise ValueError("bug fixes must add or update a checked-in property test")
                if not present(entry.get("reproducer")):
                    raise ValueError("bug fixes need a failing seed, fixture or trace")
            invariants = entry.get("invariants")
            if not isinstance(invariants, list) or not invariants:
                raise ValueError("expected at least one invariant")
            for invariant in invariants:
                if not isinstance(invariant, dict) or not present(invariant.get("statement")):
                    raise ValueError("expected an invariant statement")
                artifact = invariant.get("artifact")
                if (
                    invariant.get("method") not in ("proof", "counterexample")
                    or not valid_path(artifact) or artifact not in files
                    or artifact.startswith(("evidence/", ".github/"))
                ):
                    raise ValueError("each invariant needs a linked proof or counterexample artifact")
            covered.update(scope)
        except (ValueError, subprocess.CalledProcessError) as exc:
            errors.append(f"{path}: {exc}")
    errors.extend(f"{path}: missing changed evidence record" for path in sorted(affected - covered))
    for path in sorted(name for name in affected if SOURCE.fullmatch(name) and name in files):
        patch = git("diff", "--no-ext-diff", "--no-textconv", "--unified=0", base, head, "--", path)
        lineno = None
        for line in patch.splitlines():
            hunk = re.match(r"^@@ -[\d,]+ \+(\d+)(?:,\d+)? @@", line)
            if hunk:
                lineno = int(hunk[1])
            elif lineno is not None and line[:1] in ("+", " "):
                if line.startswith("+") and COMMENT.match(line[1:]) and RULE.search(line[1:]):
                    errors.append(f"{path}:{lineno}: encode the constraint instead of commenting or suppressing it")
                lineno += 1
    return errors


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("base")
    parser.add_argument("head")
    args = parser.parse_args()
    try:
        base, head = (
            git("rev-parse", "--verify", "--end-of-options", revision + "^{commit}").strip()
            for revision in (args.base, args.head)
        )
        errors = check(base, head)
    except subprocess.CalledProcessError:
        print("evidence lint: could not read Git history", file=sys.stderr)
        return 2
    if errors:
        print("\n".join(errors), file=sys.stderr)
        return 1
    print("evidence lint: passed")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
