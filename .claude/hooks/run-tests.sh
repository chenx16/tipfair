#!/usr/bin/env bash
# Stop hook: run the unit tests before Claude finishes. On failure, block the stop and
# hand the failing output back to Claude so it fixes the tests (or explains why).
set -uo pipefail

input="$(cat)"
# Avoid an endless loop: if Claude is already continuing because of this hook, let it stop.
if [ "$(jq -r '.stop_hook_active // false' <<<"$input")" = "true" ]; then
  exit 0
fi

cd "${CLAUDE_PROJECT_DIR:-$(pwd)}" || exit 0
if out="$(npm test --silent 2>&1)"; then
  exit 0
fi

summary="$(printf '%s\n' "$out" | grep -E 'FAIL|✗|×|AssertionError|Expected|Received|Test Files|Tests ' | head -40)"
[ -z "$summary" ] && summary="$(printf '%s\n' "$out" | tail -40)"
jq -n --arg r "npm test failed. Fix the failing tests before finishing (do not edit a test unless it is wrong):
$summary" '{decision: "block", reason: $r}'
exit 0
