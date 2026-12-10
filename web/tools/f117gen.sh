#!/bin/bash
# F-117A: regenerate the VGAME data accessors and a fresh c2ts draft of the f117-re C.
#   tools/f117gen.sh [f117-re/src] [draft dir]
set -e
cd "$(dirname "$0")/.."
F=${1:-../../f117-re/src}
OUT=${2:-tmp/f117-c2ts}
mkdir -p "$OUT"
VGEN_GLOBALS="$OUT/globals.json" npx tsx tools/vgen.ts src/f117/vgdata.generated.ts "$F/vgame.sym" -- "$F/vgame.h" "$F"/vg*.c
C2TS_GLOBALS="$OUT/globals.json" C2TS_DATA=./vgdata.generated C2TS_COMM=./comm C2TS_EXT=./vgext \
    npx tsx tools/c2ts.ts "$OUT" -- "$F/vgame.h" -- "$F"/vg*.c
