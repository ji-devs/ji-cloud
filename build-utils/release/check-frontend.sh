#!/usr/bin/env bash
# REMOTE, only reads: whether visitors get the new frontend after a deploy. Fastly keeps a file for up to a year unless the
# purge function tells it to drop it, and nothing says so when that failed.
# See documentation/docs/operations/ci-cd.md.
#
#   bash build-utils/release/check-frontend.sh release 2026-12-28T10:30Z    since when every file has to be from
set -euo pipefail

case "${1:-}" in
  sandbox) host=https://frontend.sandbox.jigzi.org ;;
  release) host=https://frontend.jigzi.org ;;
  *) echo "Usage: $0 sandbox|release <time>" >&2; exit 1 ;;
esac
since=$(date -d "${2:?since when, such as 2026-12-28T10:30Z}" +%s)

cd "$(dirname "$0")/../../frontend/src/entries"
files=(static/head.css)
while read -r entry; do files+=("${entry:2}/js/index.js"); done < <(find . -name index.tsx -printf '%h\n' | sort)

old=0
for file in "${files[@]}"; do
  headers=$(curl -sS -m 20 -I -H 'Accept-Encoding: gzip' "$host/$file" | tr -d '\r')
  changed=$(sed -n 's/^last-modified: //Ip' <<< "$headers" | tail -1)
  packed=$(sed -n 's/^content-encoding: //Ip' <<< "$headers" | tail -1)
  if [ -n "$changed" ] && [ "$(date -d "$changed" +%s)" -ge "$since" ]; then state=ok; else state=OLD; old=$((old + 1)); fi
  printf '%-4s %-36s %s  %s\n' "$state" "$file" "${changed:-missing}" "${packed:-uncompressed}"
done
echo "$old of ${#files[@]} are old or missing"
[ "$old" = 0 ]
