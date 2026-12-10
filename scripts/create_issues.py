#!/usr/bin/env python3
"""Create one GitHub Issue per `### ` section in docs/sprints/issues.md.

Usage (from the repo root, after `gh auth login`):
    python3 scripts/create_issues.py            # create issues
    python3 scripts/create_issues.py --dry-run  # only print titles
"""

import pathlib
import subprocess
import sys

ISSUES_FILE = pathlib.Path(__file__).resolve().parent.parent / "docs" / "sprints" / "issues.md"


def parse_issues(text: str) -> list[tuple[str, str]]:
    issues: list[tuple[str, str]] = []
    title: str | None = None
    body: list[str] = []
    for line in text.splitlines():
        if line.startswith("### "):
            if title:
                issues.append((title, "\n".join(body).strip()))
            title, body = line[4:].strip(), []
        elif line.startswith("## ") or line.strip() == "---":
            if title:
                issues.append((title, "\n".join(body).strip()))
            title, body = None, []
        elif title is not None:
            body.append(line)
    if title:
        issues.append((title, "\n".join(body).strip()))
    return issues


def main() -> None:
    dry_run = "--dry-run" in sys.argv
    issues = parse_issues(ISSUES_FILE.read_text(encoding="utf-8"))
    for title, body in issues:
        print(f"- {title}")
        if not dry_run:
            subprocess.run(["gh", "issue", "create", "--title", title, "--body", body], check=True)
    print(f"{len(issues)} issues {'found' if dry_run else 'created'}.")


if __name__ == "__main__":
    main()
