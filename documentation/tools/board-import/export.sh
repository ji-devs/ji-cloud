#!/usr/bin/env bash
# Export every docs/assets/diagrams/*.drawio to an editable .drawio.svg (diagram embedded),
# then remove the intermediate .drawio. Needs draw.io Desktop's CLI (`drawio`).
set -euo pipefail
cd "$(dirname "$0")/../../docs/assets/diagrams"
for f in *.drawio; do
  out="${f%.drawio}.drawio.svg"
  drawio --export --format svg --embed-diagram --embed-svg-fonts false --border 10 --output "$out" "$f" >/dev/null 2>&1
  [ -s "$out" ] || { echo "export failed: $f" >&2; exit 1; }
  rm "$f"
done
ls *.drawio.svg | wc -l
