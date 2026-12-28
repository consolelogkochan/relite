#!/usr/bin/env bash
# 事前確認：今のブランチと先頭のコミットと、作業ツリーの変更の行数と一覧を出す。
# 使い方：scripts/precheck.sh [見込みのコミット（短いハッシュ）] [見込みの行数]
#   見込みを渡すと、それぞれ「合う／違う」を出し、1つでも違えば 1 で終わる。
#   渡さなければ、出すだけで 0 で終わる。
set -euo pipefail

if [ "$#" -gt 2 ]; then
    echo "使い方：scripts/precheck.sh [見込みのコミット] [見込みの行数]" >&2
    exit 2
fi

cd "$(git rev-parse --show-toplevel)"

expect_commit="${1:-}"
expect_lines="${2:-}"

branch_line="$(git status -sb | head -n 1)"
head_line="$(git log --oneline -1)"
status="$(git status --short)"
if [ -z "$status" ]; then
    lines=0
else
    lines="$(printf '%s\n' "$status" | wc -l | tr -d ' ')"
fi

echo "ブランチ：${branch_line}"
echo "先頭：${head_line}"
echo "変更の行数：${lines}"
if [ "$lines" -gt 0 ]; then
    printf '%s\n' "$status" | sed 's/^/  /'
fi

ng=0
if [ -n "$expect_commit" ]; then
    if ! [[ "$expect_commit" =~ ^[0-9a-f]{4,40}$ ]]; then
        echo "見込みのコミットの形が、16進の4〜40文字ではありません：${expect_commit}" >&2
        exit 2
    fi
    full="$(git rev-parse HEAD)"
    if [[ "$full" == "$expect_commit"* ]]; then
        echo "コミット：合う（見込み ${expect_commit}）"
    else
        echo "コミット：違う（見込み ${expect_commit}、今 ${full:0:7}）"
        ng=1
    fi
fi
if [ -n "$expect_lines" ]; then
    if ! [[ "$expect_lines" =~ ^[0-9]+$ ]]; then
        echo "見込みの行数が数ではありません：${expect_lines}" >&2
        exit 2
    fi
    if [ "$lines" -eq "$expect_lines" ]; then
        echo "行数：合う（見込み ${expect_lines}）"
    else
        echo "行数：違う（見込み ${expect_lines}、今 ${lines}）"
        ng=1
    fi
fi

exit "$ng"
