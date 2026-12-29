#!/usr/bin/env bash
# Rebuild the ground-level data maps from Poly Haven's CC0 1K scans.
set -euo pipefail
out="$(cd "$(dirname "$0")/.." && pwd)/public/assets/maps/relief"
work=${1:-$(mktemp -d)}
mkdir -p "$work"
cd "$work"
pack() {
  local biome=$1 scan=$2
  for kind in nor_gl diff disp; do
    local file=${scan}_${kind}.jpg
    if ! test -s "$file"; then
      curl -fsSL "https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/$scan/${scan}_${kind}_1k.jpg" -o "$file.tmp"
      mv "$file.tmp" "$file"
    fi
  done
  # Keep height away from zero so the codec preserves color in crevices.
  magick \( "${scan}_nor_gl.jpg" -channel R -separate +channel -level 20%,80% \) \
    \( "${scan}_diff.jpg" -colorspace Gray -contrast-stretch 1%x1% \) \
    \( "${scan}_nor_gl.jpg" -channel G -separate +channel -level 20%,80% \) \
    \( "${scan}_disp.jpg" -colorspace Gray -contrast-stretch 0.5%x0.5% +level 10%,98% -posterize 24 \) \
    -channel RGBA -combine -set colorspace sRGB -quality 86 -define webp:method=5 "$out/$biome-detail.webp"
}
pack bastion cracked_concrete_02
pack basin red_mud_stones
pack plains stony_dirt_path
pack steppe snow_03
