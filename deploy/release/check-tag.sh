#!/usr/bin/env bash
# Release のジョブの最初の確かめ。タグの形と、タグのコミットが main の上にあることを見る。
# 使い方：check-tag.sh <タグ> <main を指す参照（CI では origin/main）>
# 通れば、タグのコミットの完全なハッシュを標準出力に出す。通らなければ、理由を出して 1 で終わる。
set -euo pipefail

if [ "$#" -ne 2 ]; then
    echo "使い方：check-tag.sh <タグ> <main を指す参照>" >&2
    exit 2
fi

tag="$1"
main_ref="$2"

# タグの形は rYYYYMMDD-N（サーバーの deploy.sh と同じ形）
if ! [[ "$tag" =~ ^r[0-9]{8}-[1-9][0-9]*$ ]]; then
    echo "タグの形が rYYYYMMDD-N ではありません：${tag}" >&2
    exit 1
fi

if ! commit="$(git rev-parse --verify --quiet "refs/tags/${tag}^{commit}")"; then
    echo "タグが見つかりません：${tag}" >&2
    exit 1
fi

# 取り出した作業ツリーが、タグのコミットそのものであること
head="$(git rev-parse HEAD)"
if [ "$head" != "$commit" ]; then
    echo "取り出したコミット（${head}）が、タグのコミット（${commit}）と違います。" >&2
    exit 1
fi

if ! main_commit="$(git rev-parse --verify --quiet "${main_ref}^{commit}")"; then
    echo "main を指す参照が見つかりません：${main_ref}" >&2
    exit 1
fi

# タグのコミットが main の履歴の中にある（main の先頭か、その祖先）こと
if ! git merge-base --is-ancestor "$commit" "$main_commit"; then
    echo "タグのコミット（${commit}）は main の上にありません。Release は作りません。" >&2
    exit 1
fi

echo "$commit"
