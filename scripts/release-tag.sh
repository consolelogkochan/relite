#!/usr/bin/env bash
# タグと Release：今の main の先頭にタグを付けて push し、Release のワークフローの run が終わるまで待ち、
# 2つのジョブ（build・publish）の結果を出す。人が手元で打つ。サーバーには触れない。
# 使い方：scripts/release-tag.sh [--dry-run] <タグ（rYYYYMMDD-N）>
#   --dry-run：確かめだけをして、打つ命令を出す（タグは付けない・push しない・待たない）
# 通れば 0。形が違う・main の先頭でない・作業ツリーに変更がある・タグがもうある・run が落ちた、では 0 以外。
set -euo pipefail

usage() {
    echo "使い方：scripts/release-tag.sh [--dry-run] <タグ（rYYYYMMDD-N）>" >&2
    exit 2
}

dry_run=0
tag=''
for arg in "$@"; do
    case "$arg" in
        --dry-run) dry_run=1 ;;
        -*) usage ;;
        *) [ -z "$tag" ] || usage; tag="$arg" ;;
    esac
done
[ -n "$tag" ] || usage

cd "$(git rev-parse --show-toplevel)"

# タグの形は rYYYYMMDD-N（deploy/release/check-tag.sh とサーバーの deploy.sh と同じ形）
if ! [[ "$tag" =~ ^r[0-9]{8}-[1-9][0-9]*$ ]]; then
    echo "タグの形が rYYYYMMDD-N ではありません：${tag}" >&2
    exit 1
fi

branch="$(git rev-parse --abbrev-ref HEAD)"
if [ "$branch" != 'main' ]; then
    echo "今のブランチが main ではありません：${branch}" >&2
    exit 1
fi
if [ -n "$(git status --short)" ]; then
    if [ "$dry_run" -eq 1 ]; then
        echo "（注意）作業ツリーに変更があります。本番の前には、コミットするか戻してください。" >&2
    else
        echo "作業ツリーに変更があります。コミットするか戻してから。" >&2
        exit 1
    fi
fi

echo "origin の main を取ってきます（git fetch origin main --tags）"
git fetch --quiet origin main --tags
head="$(git rev-parse HEAD)"
remote_main="$(git rev-parse origin/main)"
if [ "$head" != "$remote_main" ]; then
    echo "手元の main（${head:0:7}）が origin の main（${remote_main:0:7}）と違います。push か pull を先に。" >&2
    exit 1
fi
if git rev-parse --verify --quiet "refs/tags/${tag}" >/dev/null; then
    echo "タグはもうあります：${tag}" >&2
    exit 1
fi

echo "タグを付けるコミット：$(git log --oneline -1)"

if [ "$dry_run" -eq 1 ]; then
    echo "（--dry-run。下の命令は打ちません）"
    echo "  git tag ${tag} ${head:0:7}"
    echo "  git push origin ${tag}"
    echo "  gh run list --workflow release.yml --event push --branch ${tag} --limit 1 --json databaseId"
    echo "  gh run watch <run の番号> --exit-status"
    echo "  gh run view <run の番号> --json jobs"
    exit 0
fi

git tag "$tag" "$head"
git push origin "$tag"

# push の後、run が現れるまで少し待つ（最大で約60秒）
run_id=''
for _ in $(seq 1 12); do
    run_id="$(gh run list --workflow release.yml --event push --branch "$tag" --limit 1 \
        --json databaseId --jq '.[0].databaseId // empty')"
    [ -n "$run_id" ] && break
    sleep 5
done
if [ -z "$run_id" ]; then
    echo "Release の run が見つかりません。Actions の画面で見てください。" >&2
    exit 1
fi

echo "Release の run：${run_id}（終わるまで待ちます）"
watch_status=0
gh run watch "$run_id" --exit-status >/dev/null || watch_status=$?

echo "ジョブの結果："
gh run view "$run_id" --json jobs --jq '.jobs[] | "  \(.name)：\(.conclusion)"'

if [ "$watch_status" -ne 0 ]; then
    echo "Release の run が通りませんでした（run ${run_id}）。サーバーに置かないでください。" >&2
    exit 1
fi
echo "Release の run が通りました（run ${run_id}）。次は置く手順の4番（サーバーで deploy.sh ${tag}）。"
