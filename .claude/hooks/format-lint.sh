#!/usr/bin/env bash
# PostToolUse hook (Edit|Write|MultiEdit): run Prettier and ESLint --fix on the edited file.
# Remaining ESLint problems are reported back to Claude (exit 2 + stderr).
set -uo pipefail

input="$(cat)"
file="$(jq -r '.tool_input.file_path // empty' <<<"$input")"
[ -z "$file" ] || [ ! -f "$file" ] && exit 0

root="${CLAUDE_PROJECT_DIR:-$(pwd)}"
case "$file" in "$root"/*) ;; *) exit 0 ;; esac # only files inside the project
case "$file" in "$root"/node_modules/*) exit 0 ;; esac
cd "$root" || exit 0

# Prettier honours .prettierignore; --ignore-unknown skips files it cannot parse.
npx --no-install prettier --write --ignore-unknown --log-level warn "$file" >&2 || true

case "$file" in
  *.ts | *.tsx | *.js | *.jsx | *.mjs | *.cjs)
    if ! out="$(npx --no-install eslint --fix --no-warn-ignored "$file" 2>&1)"; then
      echo "ESLint found problems it could not auto-fix in ${file#"$root"/}:" >&2
      echo "$out" >&2
      exit 2
    fi
    ;;
esac
exit 0
