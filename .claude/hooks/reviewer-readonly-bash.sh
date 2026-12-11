#!/usr/bin/env bash
# PreToolUse hook (Bash) for the security-reviewer sub-agent only (wired in its frontmatter).
# Allows read-only commands the reviewer needs; blocks everything else.
# Exit 2 blocks the tool call; stderr is fed back to the agent as the reason.
set -euo pipefail

input="$(cat)"
cmd="$(jq -r '.tool_input.command // empty' <<<"$input")"
[ -z "$cmd" ] && exit 0

block() {
  echo "Blocked for security-reviewer (read-only): $1. Allowed: git diff/log/show/fetch/status/rev-parse/check-ignore/branch --show-current, gh pr diff/view, npm audit, grep/head/tail/wc/cut, true." >&2
  exit 2
}

# Secrets stay unread, even through the shell.
grep -qE '\.env' <<<"$cmd" && block "command mentions .env"

# Drop single-quoted text (e.g. grep patterns containing '|'): the shell expands nothing inside it.
bare="$(sed "s/'[^']*'/Q/g" <<<"$cmd")"

# No redirects, command substitution, sequencing, backgrounding or multi-line scripts.
grep -qE "[<>\`;']|\\\$\(|\\\$\{|(^|[^&])&([^&]|$)" <<<"$bare" && block "redirects, substitution, ';' and '&' are not allowed"
[ "$(wc -l <<<"$bare")" -gt 1 ] && block "multi-line commands are not allowed"
grep -qE -- '--output|--ext-diff|--textconv|-c [a-z]' <<<"$bare" && block "options that write files or run helpers are not allowed"

# Every segment of a pipeline / && / || chain must start with an allowed read-only command.
while IFS= read -r seg; do
  seg="$(sed -E 's/^[[:space:]]+|[[:space:]]+$//g' <<<"$seg")"
  [ -z "$seg" ] && continue
  case "$seg" in
    "git diff" | "git diff "* | "git log" | "git log "* | "git show "* | "git fetch "* | \
      "git status" | "git status "* | "git rev-parse "* | "git check-ignore "* | \
      "git branch --show-current" | \
      "gh pr diff "* | "gh pr view "* | \
      "npm audit" | "npm audit "* | \
      "grep "* | "head" | "head "* | "tail" | "tail "* | "wc" | "wc "* | "cut "* | "true") ;;
    *) block "'${seg%% *}…' is not on the allow-list" ;;
  esac
done < <(sed -E 's/\|\||&&|\|/\n/g' <<<"$bare")

exit 0
