#!/usr/bin/env bash
# 写したフォルダを relite-<タグ>.tar.gz に固め、sha256 のファイル（「<sha256>  <ファイルの名前>」の1行）を作る。
# 持ち主の名前は入れない（番号 0 にする）。
# 使い方：pack.sh <写したフォルダ> <タグ> <出す先のフォルダ>
set -euo pipefail

if [ "$#" -ne 3 ]; then
    echo "使い方：pack.sh <写したフォルダ> <タグ> <出す先のフォルダ>" >&2
    exit 2
fi

dir="$1"
tag="$2"
out="$3"
name="relite-${tag}.tar.gz"

mkdir -p "$out"
tar --sort=name --owner=0 --group=0 --numeric-owner -czf "${out}/${name}" -C "$dir" .
(
    cd "$out"
    sha256sum "$name" > "${name}.sha256"
    cat "${name}.sha256"
)
