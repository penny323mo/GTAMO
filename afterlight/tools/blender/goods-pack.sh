#!/bin/sh
# Sixteen shop walls on one sheet, four across. Order as in src/city/goods-picture.ts.
set -e
i=0;f=;v=
for k in grocer pharmacy books clothes shoes bags electric phones hardware flowers bakery tea toys fruit optician watches; do
  set -- "$@" -i "$1/$k.png"; f="$f[$i]scale=684:342:flags=lanczos,eq=saturation=.9[v$i];"; v="$v[v$i]"; i=$((i+1))
done
out=$2; shift 2
ffmpeg -v error -y "$@" -filter_complex "$f${v}xstack=inputs=16:grid=4x4" -frames:v 1 -q:v 4 "$out"
