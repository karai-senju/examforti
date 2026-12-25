#!/usr/bin/env bash
# Fails when the public repo would leak exam content. Run from the repo root.
set -euo pipefail

status=0
fail() {
  printf 'guard: %s\n' "$@" >&2
  status=1
}

# $1 is the message; the rest are git pathspecs that must match no tracked file.
forbid() {
  local message=$1 found
  shift
  found=$(git ls-files -- "$@")
  [ -z "$found" ] || fail "$message" "$found"
}

forbid 'files in private/ are tracked; plaintext questions never enter git:' ':(icase)private' ':(icase)*/private/*'

images=()
for ext in png apng jpg jpeg jfif gif webp bmp tif tiff avif heic jxl ico svg svgz pdf; do
  images+=(":(icase)*.$ext")
done
forbid 'image files are tracked outside fixtures/ and design/:' "${images[@]}" ':(exclude)fixtures' ':(exclude)design'

forbid 'questions.json is tracked outside fixtures/:' \
  ':(icase)questions.json' ':(icase)*/questions.json' ':(exclude)fixtures'

[ "$(head -c 4 public/bundle.bin 2>/dev/null | tr -d '\0')" = EXF1 ] ||
  fail 'public/bundle.bin is missing or does not start with EXF1 (run: npm run encrypt)'

exit "$status"
