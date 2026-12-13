#!/usr/bin/env bash
# PR preview comment (#82). One comment per PR, found by its first line (MARKER), shows where
# the PR's Vercel preview is.
#
#   preview-comment.sh render <state>   print the comment (no network)
#
# States: success, failure, skipped (a required check failed, nothing deployed), building (reads
# the previous comment on stdin and keeps its URL, marked outdated).
# Inputs (env): PREVIEW_URL, HEAD_SHA, RUN_URL, NOW (optional, default: current UTC time).
set -euo pipefail

MARKER="<!-- tipfair-preview -->"
SIGN_IN="Sign-in: Google sign-in works on production and localhost only. Each preview gets a new URL, which can't be registered as an OAuth redirect URI. Previews are built for branches in this repo only; fork and Dependabot PRs get none."

# The last real preview, as a hidden line: building comments carry it forward unchanged.
DATA_RE='^<!-- tipfair-preview-data url=([^ ]+) sha=([0-9a-f]{40}) -->$'
VERCEL_URL_RE='^https://[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*\.vercel\.app$'

SHA_RE='^[0-9a-f]{40}$'
RUN_URL_RE='^https://github\.com/[A-Za-z0-9._/-]+$'

# Refuse anything that is not what CI hands us, so nothing odd ends up in the comment.
check_inputs() {
  local state="$1"
  [[ "${HEAD_SHA:-}" =~ $SHA_RE ]] || { echo "preview-comment: HEAD_SHA is not a full commit SHA" >&2; exit 65; }
  [[ "${RUN_URL:-}" =~ $RUN_URL_RE ]] || { echo "preview-comment: RUN_URL is not a github.com link" >&2; exit 65; }
  if [ "$state" = success ] && ! [[ "${PREVIEW_URL:-}" =~ $VERCEL_URL_RE ]]; then
    echo "preview-comment: PREVIEW_URL is not an https://….vercel.app URL" >&2
    exit 65
  fi
}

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

render_building() {
  local line old_url="" old_sha=""
  while IFS= read -r line; do
    [[ "$line" =~ $DATA_RE ]] || continue
    # Copy both groups before the URL check overwrites BASH_REMATCH.
    local url="${BASH_REMATCH[1]}" sha="${BASH_REMATCH[2]}"
    if [[ "$url" =~ $VERCEL_URL_RE ]]; then
      old_url="$url"
      old_sha="$sha"
    fi
    break
  done
  printf '%s\n' "$MARKER"
  if [ -n "$old_url" ]; then
    printf '<!-- tipfair-preview-data url=%s sha=%s -->\n' "$old_url" "$old_sha"
  fi
  printf '### Preview\n\n'
  printf '⏳ **Building preview** for `%s`… (started %s, [CI run](%s))\n\n' "${HEAD_SHA:0:7}" "$now" "$RUN_URL"
  if [ -n "$old_url" ]; then
    printf 'Previous preview, **outdated (built from `%s`)**: %s\n\n' "${old_sha:0:7}" "$old_url"
  fi
  printf '%s\n' "$SIGN_IN"
}

mode="${1:-}"
state="${2:-}"
case "$state" in
  success | failure | skipped | building) check_inputs "$state" ;;
esac

case "$mode:$state" in
  render:success) render_success ;;
  render:failure) render_failure ;;
  render:skipped) render_skipped ;;
  render:building) render_building ;;
  *)
    echo "usage: preview-comment.sh render <success|failure|skipped|building>" >&2
    exit 64
    ;;
esac
