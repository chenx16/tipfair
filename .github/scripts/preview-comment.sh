#!/usr/bin/env bash
# PR preview comment (#82). One comment per PR, found by its first line (MARKER), shows where
# the PR's Vercel preview is.
#
#   preview-comment.sh render <state>   print the comment (no network)
#   preview-comment.sh post <state>     create or update the PR's comment through `gh api`
#
# States: success, failure, skipped (a required check failed, nothing deployed), building (reads
# the previous comment on stdin and keeps its URL, marked outdated).
# Inputs (env): PREVIEW_URL, HEAD_SHA, RUN_URL, NOW (optional, default: current UTC time);
# for post also GH_TOKEN, REPO (owner/name) and PR_NUMBER.
#
# post writes nothing when the PR's head is no longer HEAD_SHA (a newer push owns the comment),
# edits only a comment by github-actions[bot] that starts with MARKER (so nobody else's comment
# is ever touched) and deletes the bot's duplicates of it, never writes "building" over the
# finished preview of the same commit, and posts a failure instead of a URL that is not a Vercel preview.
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

BOT="github-actions[bot]"
REPO_RE='^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$'
PR_RE='^[1-9][0-9]*$'

# True (and says so) when the PR's head is no longer HEAD_SHA: a newer run owns the comment.
head_moved() {
  local head
  head="$(gh api "repos/$REPO/pulls/$PR_NUMBER" --jq .head.sha)"
  if [ "$head" != "$HEAD_SHA" ]; then
    echo "PR #$PR_NUMBER is now at ${head:0:7}, not ${HEAD_SHA:0:7}: leaving the comment to the newer run."
    return 0
  fi
  return 1
}

post() {
  local state="$1"
  [[ "${REPO:-}" =~ $REPO_RE ]] && [[ "$REPO" != *..* ]] || { echo "preview-comment: bad REPO" >&2; exit 65; }
  [[ "${PR_NUMBER:-}" =~ $PR_RE ]] || { echo "preview-comment: bad PR_NUMBER" >&2; exit 65; }
  if [ "$state" = success ] && ! [[ "${PREVIEW_URL:-}" =~ $VERCEL_URL_RE ]]; then
    echo "::warning::The deploy step's output is not a Vercel preview URL; reporting a failure."
    state=failure
  fi
  check_inputs "$state"

  head_moved && return 0

  local mine existing id previous body extra
  # The bot's preview comments, oldest first. Normally one; two runs racing before the
  # concurrency group existed could have made more.
  mine="$(gh api --paginate "repos/$REPO/issues/$PR_NUMBER/comments" |
    jq -s --arg bot "$BOT" --arg marker "$MARKER" \
      'add // [] | map(select(.user.login == $bot and (.body | startswith($marker + "\n"))))')"
  existing="$(jq '.[0] // {}' <<<"$mine")"
  id="$(jq -r '.id // empty' <<<"$existing")"
  previous="$(jq -r '.body // ""' <<<"$existing")"
  # A late or re-run "building" must not hide the finished preview of this same commit.
  # (HEAD_SHA is checked to be 40 hex characters, so it is safe inside the pattern.)
  if [ "$state" = building ] && grep -qE "^<!-- tipfair-preview-data url=[^ ]+ sha=$HEAD_SHA -->$" <<<"$previous"; then
    echo "The comment already shows the preview of ${HEAD_SHA:0:7}: not marking it as building."
    return 0
  fi
  body="$(render "$state" <<<"$previous")"

  # Check again right before writing: a push may have landed while we read the comments.
  head_moved && return 0
  if [ -n "$id" ]; then
    gh api -X PATCH "repos/$REPO/issues/comments/$id" -f "body=$body" >/dev/null
    echo "Updated the preview comment ($state)."
    # Keep one comment: delete the bot's other preview comments (never anyone else's).
    for extra in $(jq -r '.[1:][].id' <<<"$mine"); do
      gh api -X DELETE "repos/$REPO/issues/comments/$extra" >/dev/null
      echo "Deleted duplicate preview comment $extra."
    done
  else
    gh api -X POST "repos/$REPO/issues/$PR_NUMBER/comments" -f "body=$body" >/dev/null
    echo "Created the preview comment ($state)."
  fi
}

render() {
  case "$1" in
    success) render_success ;;
    failure) render_failure ;;
    skipped) render_skipped ;;
    building) render_building ;;
  esac
}

mode="${1:-}"
state="${2:-}"
case "$mode:$state" in
  render:success | render:failure | render:skipped | render:building)
    check_inputs "$state"
    render "$state"
    ;;
  post:success | post:failure | post:skipped | post:building) post "$state" ;;
  *)
    echo "usage: preview-comment.sh <render|post> <success|failure|skipped|building>" >&2
    exit 64
    ;;
esac
