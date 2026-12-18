#!/usr/bin/env bash
# Exercise the real terminal reader in an isolated session directory.
set -eu
script="$(cd "$(dirname "$0")/.." && pwd)/bin/statusline.sh"
TMPDIR="$(mktemp -d)"
export TMPDIR
trap 'rm -rf "$TMPDIR"' EXIT
mkdir "$TMPDIR/vitals"
file="$TMPDIR/vitals/test.line"
check() {
  local actual
  actual="$(printf '%s' '{"session_id":"test","model":{"display_name":"A\u001b\n\u009bB"},"context_window":{"used_percentage":35}}' | bash "$script")"
  if [ "$actual" != "$1" ]; then
    printf 'Unexpected output for %s\n' "$2" >&2
    exit 1
  fi
}

fallback='AB · ctx 35%'
check "$fallback" fallback
printf '● Zażółć\033\007\n\r\302\233X' > "$file"
check '● ZażółćX' controls
: > "$file"
check '' off
printf '%4097s' x > "$file"
check "$fallback" oversized
mv "$file" "$TMPDIR/target"
printf 'private' > "$TMPDIR/target"
ln -s "$TMPDIR/target" "$file"
check "$fallback" symlink
rm "$file"
mkfifo "$file"
check "$fallback" fifo
