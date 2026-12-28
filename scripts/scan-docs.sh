#!/usr/bin/env bash
# docs の走査：docs/ の差分の「足した行」を、語の一覧の語と、IPv4 の形と、ホームのパスの形で探す。
# 使い方：
#   scripts/scan-docs.sh <基準>   基準から HEAD までの差分（git diff <基準>..HEAD -- docs）を見る
#   scripts/scan-docs.sh          作業ツリーの差分（HEAD との差分と、まだ追跡していない docs/ のファイル）を見る
# 当たった行を「ファイル:行　語　本文」で出す。0件なら 0、当たれば 1 で終わる。
# 語の一覧（.handbook/claude-code/scan-words.txt。公開しない所）が無ければ 2 で止まる。
# 当たった行が本当にまずいかは判定しない（人か Claude Code が目で見る）。
set -euo pipefail

cd "$(git rev-parse --show-toplevel)"

words_file='.handbook/claude-code/scan-words.txt'

if [ "$#" -gt 1 ]; then
    echo "使い方：scripts/scan-docs.sh [基準]" >&2
    exit 2
fi
if [ ! -f "$words_file" ]; then
    echo "語の一覧が見つかりません：${words_file}。走査を止めます。" >&2
    exit 2
fi

if [ "$#" -eq 1 ]; then
    base="$1"
    if ! git rev-parse --verify --quiet "${base}^{commit}" >/dev/null; then
        echo "基準のコミットが見つかりません：${base}" >&2
        exit 2
    fi
    target="${base}..HEAD"
    diff_text="$(git diff -U0 --no-color --no-ext-diff "${base}..HEAD" -- docs)"
else
    target='作業ツリー'
    diff_text="$(git diff -U0 --no-color --no-ext-diff HEAD -- docs)"
    # まだ追跡していないファイルは、全部の行を足した行として扱う
    while IFS= read -r f; do
        [ -n "$f" ] || continue
        n="$(wc -l <"$f" | tr -d ' ')"
        diff_text="${diff_text}
+++ b/${f}
@@ -0,0 +1,${n} @@
$(sed 's/^/+/' "$f")"
    done < <(git ls-files --others --exclude-standard -- docs)
fi

added="$(printf '%s\n' "$diff_text" | grep -c '^+[^+]' || true)"

hits="$(printf '%s\n' "$diff_text" | awk -v words_file="$words_file" '
    BEGIN {
        nw = 0
        while ((getline line < words_file) > 0) {
            sub(/\r$/, "", line)
            if (line ~ /^[ \t]*#/ || line ~ /^[ \t]*$/) continue
            words[++nw] = line
        }
        close(words_file)
    }
    /^\+\+\+ / { file = substr($0, 7); next }
    /^@@ / {
        # @@ -a,b +c,d @@ の c を取る
        s = $0
        sub(/^@@ -[0-9,]+ \+/, "", s)
        sub(/[, ].*$/, "", s)
        lineno = s + 0
        next
    }
    /^\+/ {
        text = substr($0, 2)
        for (i = 1; i <= nw; i++) {
            if (index(text, words[i]) > 0) print file ":" lineno "\t" words[i] "\t" text
        }
        if (text ~ /(^|[^0-9.])[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+([^0-9.]|$)/) print file ":" lineno "\tIPv4 の形\t" text
        if (text ~ /\/(Users|home)\/[A-Za-z0-9._-]+/ || text ~ /-Users-[A-Za-z0-9]/ || text ~ /[A-Za-z]:\\Users\\/) print file ":" lineno "\tホームのパスの形\t" text
        lineno++
        next
    }
')"

echo "走査した差分：${target}（docs/ の足した行 ${added} 行）"
if [ -z "$hits" ]; then
    echo "当たり：0件"
    exit 0
fi
count="$(printf '%s\n' "$hits" | wc -l | tr -d ' ')"
echo "当たり：${count}件（ファイル:行　語　本文）"
printf '%s\n' "$hits"
exit 1
