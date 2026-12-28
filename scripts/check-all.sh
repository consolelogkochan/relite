#!/usr/bin/env bash
# 検査一式：Sail の中で、テスト・書き方・型・ビルド・監査の11を順に回す。
# 使い方：scripts/check-all.sh
#   1つずつ「名前・通った／落ちた・件数」を1行で出し、最後に一覧の表を出す。
#   落ちたものがあっても最後まで回す。落ちたものは、その出力の末尾だけを出す。
#   全部が通れば 0、1つでも落ちれば 1 で終わる。Sail が動いていなければ 2 で止まる。
set -euo pipefail

cd "$(git rev-parse --show-toplevel)"

sail=./vendor/bin/sail
tail_lines=40

if [ ! -x "$sail" ]; then
    echo "Sail が見つかりません（${sail}）。composer install を先に。" >&2
    exit 2
fi
if ! "$sail" ps --status running --services 2>/dev/null | grep -qx 'laravel.test'; then
    echo "Sail が動いていません。./vendor/bin/sail up -d を先に。" >&2
    exit 2
fi

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

# 名前と命令（Sail の後に続く引数）。順に回す
names=(
    'PHPUnit'
    'Vitest'
    'Pint（確かめだけ）'
    'Larastan（max）'
    '型の検査'
    'ESLint'
    'Prettier（確かめだけ）'
    'build'
    'composer audit --locked'
    'npm audit --omit=dev --audit-level=high'
    'npm audit --audit-level=critical'
)
commands=(
    'artisan test'
    'npm run test'
    'composer lint:check'
    'composer analyse'
    'npm run types:check'
    'npm run lint'
    'npm run format:check'
    'npm run build'
    'composer audit --locked'
    'npm audit --omit=dev --audit-level=high'
    'npm audit --audit-level=critical'
)

# 色の印を落とす
strip() {
    sed -E $'s/\x1b\\[[0-9;?]*[A-Za-z]//g; s/\r$//' "$1"
}

# 出力から件数の1語を取る（取れなければ「-」）
# 呼ぶ側は count="$(count_of …)" の形にする（中で set を緩めるので、別の殻で動かす）
count_of() {
    # 語が見つからないときの grep の終わりの値で止めない
    set +e +o pipefail
    local i="$1" file="$2" text n
    text="$(strip "$file")"
    case "$i" in
        # 画面のない所で動かすと、PHPUnit・Pint・Larastan は1行の JSON で結果を出すことがある。両方の形を読む
        0) n="$(printf '%s\n' "$text" | grep -E '^[[:space:]]*Tests:' | tail -n 1 | sed -E 's/^[[:space:]]*Tests:[[:space:]]*//')"
           if [ -z "$n" ]; then
               n="$(printf '%s\n' "$text" | grep -oE '"(tests|passed|failed|assertions)":[0-9]+' | tr -d '"' | tr ':' ' ' | paste -sd ',' - | sed 's/,/, /g')"
           fi ;;
        1) n="$(printf '%s\n' "$text" | grep -E '^[[:space:]]*Tests[[:space:]]+[0-9]' | tail -n 1 | sed -E 's/^[[:space:]]*Tests[[:space:]]+//')" ;;
        2) n="$(printf '%s\n' "$text" | grep -E '(PASS|FAIL)[[:space:].]+.*file' | tail -n 1 | sed -E 's/^[[:space:]]*//; s/[[:space:]]*\.{2,}[[:space:]]*/ /')"
           if [ -z "$n" ]; then
               n="$(printf '%s\n' "$text" | grep -oE '"result":"[a-z]+"' | tail -n 1 | tr -d '"')"
           fi ;;
        3) if printf '%s\n' "$text" | grep -q 'No errors'; then n='誤り 0'
           else n="$(printf '%s\n' "$text" | grep -oE 'Found [0-9]+ errors?' | tail -n 1)"; fi
           if [ -z "$n" ]; then
               n="$(printf '%s\n' "$text" | grep -oE '"errors":[0-9]+' | tail -n 1 | sed -E 's/"errors":/誤り /')"
           fi ;;
        4) n="誤り $(printf '%s\n' "$text" | grep -cE 'error TS[0-9]+' || true)" ;;
        5) if printf '%s\n' "$text" | grep -qE '[0-9]+ problems?'; then
               n="$(printf '%s\n' "$text" | grep -oE '[0-9]+ problems? \([0-9]+ errors?, [0-9]+ warnings?\)' | tail -n 1)"
           else n='問題 0'; fi ;;
        6) if printf '%s\n' "$text" | grep -q 'All matched files use Prettier'; then n='崩れ 0'
           else n="崩れ $(printf '%s\n' "$text" | grep -E '^\[warn\]' | grep -vc 'Code style issues' || true)"; fi ;;
        7) n="$(printf '%s\n' "$text" | grep -oE 'built in [0-9.]+ ?m?s' | tail -n 1)" ;;
        8) if printf '%s\n' "$text" | grep -q 'No security vulnerability advisories found'; then n='届け出 0'
           else n="$(printf '%s\n' "$text" | grep -oE 'Found [0-9]+ security vulnerability advisor(y|ies)' | tail -n 1)"; fi ;;
        9|10) n="$(printf '%s\n' "$text" | grep -oE '(found 0 vulnerabilities|[0-9]+ (low|moderate|high|critical)? ?vulnerabilit(y|ies).*)' | tail -n 1)" ;;
    esac
    [ -n "${n:-}" ] || n='-'
    printf '%s' "$n"
}

results=()
counts=()
failed=0
total=${#names[@]}

for ((i = 0; i < total; i++)); do
    out="${work}/${i}.log"
    # shellcheck disable=SC2086 # 命令の文字列を語に分けて渡す
    if "$sail" ${commands[$i]} >"$out" 2>&1; then
        result='通った'
    else
        result='落ちた'
        failed=1
    fi
    count="$(count_of "$i" "$out")"
    results+=("$result")
    counts+=("$count")
    printf '%2d. %s：%s（%s）\n' "$((i + 1))" "${names[$i]}" "$result" "$count"
    if [ "$result" = '落ちた' ]; then
        echo "---- ${names[$i]} の出力の末尾 ${tail_lines} 行 ----"
        strip "$out" | tail -n "$tail_lines"
        echo "---- ここまで ----"
    fi
done

echo
echo '| # | 検査 | 結果 | 件数 |'
echo '| --- | --- | --- | --- |'
for ((i = 0; i < total; i++)); do
    printf '| %d | %s | %s | %s |\n' "$((i + 1))" "${names[$i]}" "${results[$i]}" "${counts[$i]}"
done

if [ "$failed" -ne 0 ]; then
    echo
    echo '落ちたものがあります。'
fi
exit "$failed"
