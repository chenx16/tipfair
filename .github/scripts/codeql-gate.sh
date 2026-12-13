#!/usr/bin/env bash
# CodeQL gate (#81): fail the job when any CodeQL result's rule has a security-severity of
# 7.0 or more (high/critical, the same bar as `npm audit --audit-level=high`). CodeQL itself
# never fails a job on findings. Fails closed: no SARIF, or SARIF that is not JSON, is an error.
#
# Usage: codeql-gate.sh <folder with the .sarif files from codeql-action/analyze `output:`>
# To accept a finding, exclude its query in .github/codeql/codeql-config.yml with a reason.
set -euo pipefail

dir="${1:?usage: codeql-gate.sh <sarif-dir>}"
shopt -s nullglob
files=("$dir"/*.sarif)
if [ "${#files[@]}" -eq 0 ]; then
  echo "::error::No SARIF files in $dir: CodeQL produced no results to check." >&2
  exit 2
fi

# One line per high/critical finding: severity, rule, file:line, message.
findings="$(jq -r -s '
  .[].runs[]
  | ([.tool.driver.rules[]?, .tool.extensions[]?.rules[]?]
     | map({key: .id, value: (.properties["security-severity"] // null)})
     | from_entries) as $severity
  | .results[]?
  | (.ruleId // .rule.id) as $rule
  | ($severity[$rule] // null) as $s
  | select($s != null and ($s | tonumber) >= 7)
  | (.locations[0].physicalLocation // {}) as $where
  | "\($s)\t\($rule)\t\($where.artifactLocation.uri // "?"):\($where.region.startLine // "?")\t\(.message.text // "")"
' "${files[@]}")"

if [ -z "$findings" ]; then
  echo "CodeQL gate: no high or critical findings."
  exit 0
fi

echo "CodeQL gate: high or critical findings (security-severity >= 7.0):"
while IFS=$'\t' read -r severity rule location message; do
  echo "::error::$rule ($severity) at $location: $message"
done <<<"$findings"
exit 1
