#!/usr/bin/env bash
# PR preview comment (#82). One comment per PR, found by its first line (MARKER), shows where
# the PR's Vercel preview is.
#
#   preview-comment.sh render <state>   print the comment (no network)
#
# Inputs (env): PREVIEW_URL, HEAD_SHA, RUN_URL, NOW (optional, default: current UTC time).
set -euo pipefail

MARKER="<!-- tipfair-preview -->"
SIGN_IN="Sign-in: Google sign-in works on production and localhost only. Each preview gets a new URL, which can't be registered as an OAuth redirect URI. Previews are built for branches in this repo only; fork and Dependabot PRs get none."

now="${NOW:-$(date -u +"%Y-%m-%d %H:%M UTC")}"

render_success() {
  local short="${HEAD_SHA:0:7}"
  printf '%s\n' "$MARKER"
  printf '<!-- tipfair-preview-data url=%s sha=%s -->\n' "$PREVIEW_URL" "$HEAD_SHA"
  printf '### Preview\n\n'
  printf '**Preview: %s**\n\n' "$PREVIEW_URL"
  printf 'Built from `%s` at %s · [CI run](%s)\n\n' "$short" "$now" "$RUN_URL"
  printf '%s\n' "$SIGN_IN"
}

render_failure() {
  printf '%s\n' "$MARKER"
  printf '### Preview\n\n'
  printf '❌ **Preview deploy failed** for `%s` at %s. [See the failed run](%s).\n\n' "${HEAD_SHA:0:7}" "$now" "$RUN_URL"
  printf 'No preview is live for this commit; any earlier preview is out of date.\n\n'
  printf '%s\n' "$SIGN_IN"
}

render_skipped() {
  printf '%s\n' "$MARKER"
  printf '### Preview\n\n'
  printf '⏭️ **No preview** for `%s`: a required check failed, so nothing was deployed (%s). [See the run](%s).\n\n' "${HEAD_SHA:0:7}" "$now" "$RUN_URL"
  printf 'Any earlier preview is out of date.\n\n'
  printf '%s\n' "$SIGN_IN"
}

mode="${1:-}"
state="${2:-}"
case "$mode:$state" in
  render:success) render_success ;;
  render:failure) render_failure ;;
  render:skipped) render_skipped ;;
  *)
    echo "usage: preview-comment.sh render <success|failure|skipped>" >&2
    exit 64
    ;;
esac
