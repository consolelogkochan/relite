#!/usr/bin/env bash
# ReLite をロリポップのサーバーに置く手順（サーバーの上で、人が SSH で1行打って動かす）。
#
#   deploy.sh <タグ>     GitHub の Release から、そのタグの固まりを取ってきて置く（タグの形は rYYYYMMDD-N）
#   deploy.sh rollback   current を1つ前の版に戻す（データベースのマイグレーションは戻さない）
#   deploy.sh version    この手順の版を表示する
#
# 正はリポジトリの deploy/deploy.sh。サーバーには ~/relite-shared/deploy.sh として人が手で置く。
# 並び（docs/environment.md の「本番」の節）：
#   ~/relite/releases/<版>/  ~/relite/shared/{.env,storage}  ~/relite/current → releases/<版>
#   ~/relite-shared/htaccess-auth（Basic 認証の設定。版の public/.htaccess の頭に足す）
#
# 試すために、次の環境変数で差し替えられる。本番では何も渡さない（既定の値を使う）。
#   RELITE_BASE         置く場所の一番上（既定はホーム）
#   RELITE_RELEASE_URL  Release の取ってくる元（既定は GitHub。<元>/<タグ>/<ファイル> の形で引く）
#   RELITE_PHP          PHP（既定は /usr/local/bin/php8.5）
#   RELITE_CHECK_URLS   パスワード無しで 401 を確かめる URL（空白で区切って複数）
set -euo pipefail
umask 077

readonly DEPLOY_SH_VERSION='3（2026-12-05）'
readonly KEEP_RELEASES=3
readonly TAG_PATTERN='^r[0-9]{8}-[1-9][0-9]*$'

base="${RELITE_BASE:-$HOME}"
release_url="${RELITE_RELEASE_URL:-https://github.com/consolelogkochan/relite/releases/download}"
php="${RELITE_PHP:-/usr/local/bin/php8.5}"
check_urls="${RELITE_CHECK_URLS:-https://relite.ikshowcase.site/}"

relite="${base}/relite"
releases="${relite}/releases"
shared="${relite}/shared"
current="${relite}/current"
auth="${base}/relite-shared/htaccess-auth"
lock="${relite}/.deploy.lock"
# 一時のフォルダ（サーバーに mktemp が無いので、決まった場所に作る。錠を取った後にだけ触る）
tmp_dir="${relite}/.deploy-tmp"

tmp=""
building=""
locked=""
release_list=()

say() {
    printf '%s\n' "$*"
}

die() {
    printf 'deploy.sh：止めました。%s\n' "$*" >&2
    exit 1
}

on_exit() {
    local status=$?
    if [ -n "$building" ] && [ -d "$building" ]; then
        rm -rf "$building"
        printf 'deploy.sh：作りかけの版（%s）を消しました。current は変わっていません。\n' "$building" >&2
    fi
    if [ -n "$tmp" ]; then
        rm -rf "$tmp"
    fi
    if [ -n "$locked" ]; then
        rmdir "$lock"
    fi
    exit "$status"
}
trap on_exit EXIT

show_version() {
    local self_hash
    self_hash="$("$php" -r 'echo hash_file("sha256", $argv[1]);' "$0" 2> /dev/null || echo '不明')"
    say "deploy.sh 版 ${DEPLOY_SH_VERSION}（このファイルの sha256 ${self_hash}）"
}

take_lock() {
    [ -d "$relite" ] || die "${relite} がありません。"
    if ! mkdir "$lock" 2> /dev/null; then
        die "ほかの deploy.sh が動いています（動いていないのに止まるなら、${lock} を消してください）。"
    fi
    locked=1
}

# 版を古い順に並べる。タグの形（rYYYYMMDD-N）は日付と番号の順。形の違う名前（手で置いた版）は、どれよりも古いとみなす
list_releases() {
    local d name
    for d in "$releases"/*/; do
        [ -d "$d" ] || continue
        name="$(basename "$d")"
        if [[ "$name" =~ ^r([0-9]{8})-([0-9]+)$ ]]; then
            printf '1 %s %09d %s\n' "${BASH_REMATCH[1]}" "$((10#${BASH_REMATCH[2]}))" "$name"
        else
            printf '0 00000000 000000000 %s\n' "$name"
        fi
    done | sort | awk '{ print $4 }'
}

# 版の名前を古い順に、配列 release_list に読む。版が0件なら空の配列にする（空の1行を1件と数えない）。
# サーバーに /dev/fd が無く、プロセス置換が使えないので、コマンド置換とヒアストリングで読む
load_releases() {
    local listing
    listing="$(list_releases)"
    release_list=()
    if [ -n "$listing" ]; then
        mapfile -t release_list <<< "$listing"
    fi
}

current_name() {
    local target
    [ -L "$current" ] || die "${current} が近道ではありません。"
    target="$(readlink "$current")"
    basename "$target"
}

switch_to() {
    ln -sfn "releases/$1" "$current"
    say "current を releases/$1 に切り替えました。"
}

# 切り替えた後の確かめ。外れても自分では戻さず、戻す手順を示す
verify_current() {
    local problems=0 url code about result
    for url in $check_urls; do
        code="$(curl -s -o /dev/null -w '%{http_code}' --max-time 15 "$url" || true)"
        if [ "$code" = 401 ]; then
            say "確かめ：${url} はパスワード無しで 401（閉じている）"
        else
            printf '確かめ：%s がパスワード無しで %s を返しました（401 のはず）。\n' "$url" "$code" >&2
            problems=$((problems + 1))
        fi
    done

    if about="$(cd "$current" && "$php" artisan about --only=environment --json)"; then
        if result="$(printf '%s' "$about" | "$php" -r '
            $j = json_decode(stream_get_contents(STDIN), true);
            $e = is_array($j) ? ($j["environment"] ?? null) : null;
            if (! is_array($e)) { echo "読めない"; exit(1); }
            echo "名前=", $e["application_name"] ?? "?", " 環境=", $e["environment"] ?? "?", " Debug=", var_export($e["debug_mode"] ?? null, true);
            exit(($e["environment"] ?? null) === "production" && ($e["debug_mode"] ?? null) === false ? 0 : 1);
        ')"; then
            say "確かめ：artisan about は ${result}"
        else
            printf '確かめ：artisan about が production・Debug OFF ではありません（%s）。\n' "$result" >&2
            problems=$((problems + 1))
        fi
    else
        printf '確かめ：artisan about が動きませんでした。\n' >&2
        problems=$((problems + 1))
    fi

    if [ "$problems" -gt 0 ]; then
        printf '\n*** 置いた後の確かめで %s 件外れました。画面を確かめ、戻すなら次を打ってください：\n    %s rollback\n' "$problems" "$0" >&2
        return 1
    fi
    say "置いた後の確かめ：すべて通りました。画面はブラウザで確かめてください。"
}

# 古い順に、残す数を超えた分を消す。今の current と、引数の版（切り替えの直前に current だった版）は消さない
prune_releases() {
    local keep_previous="${1:-}" keep_current count remove i
    keep_current="$(current_name)"
    load_releases
    count=${#release_list[@]}
    remove=$((count - KEEP_RELEASES))
    i=0
    while [ "$i" -lt "$remove" ]; do
        if [ "${release_list[$i]}" != "$keep_current" ] && [ "${release_list[$i]}" != "$keep_previous" ]; then
            rm -rf "${releases:?}/${release_list[$i]}"
            say "古い版を消しました：${release_list[$i]}"
        fi
        i=$((i + 1))
    done
}

deploy() {
    local tag="$1" name dest expected file_in_sum actual entry entries previous
    [[ "$tag" =~ $TAG_PATTERN ]] || die "タグの形が rYYYYMMDD-N ではありません：${tag}"
    take_lock

    dest="${releases}/${tag}"
    [ ! -e "$dest" ] || die "${dest} は既にあります。上書きしません（同じコミットを置き直すなら、新しいタグを付けてください）。"
    [ -d "$releases" ] || die "${releases} がありません。"
    [ -f "${shared}/.env" ] || die "${shared}/.env がありません。"
    [ -d "${shared}/storage" ] || die "${shared}/storage がありません。"
    [ -f "$auth" ] || die "${auth} がありません（Basic 認証を足せないので置きません）。"

    # 取ってくる
    name="relite-${tag}.tar.gz"
    if [ -e "$tmp_dir" ] || [ -L "$tmp_dir" ]; then
        rm -rf "$tmp_dir"
        say "前の deploy.sh が残した一時のフォルダ（${tmp_dir}）を消しました。"
    fi
    mkdir "$tmp_dir"
    tmp="$tmp_dir"
    say "取ってきます：${release_url}/${tag}/${name}"
    curl -fsSL --max-time 300 -o "${tmp}/${name}" "${release_url}/${tag}/${name}" || die "固まりを取ってこられませんでした。"
    curl -fsSL --max-time 60 -o "${tmp}/${name}.sha256" "${release_url}/${tag}/${name}.sha256" || die "sha256 のファイルを取ってこられませんでした。"

    # sha256 を比べる（サーバーに sha256sum が無いので PHP で計算する）
    read -r expected file_in_sum < "${tmp}/${name}.sha256" || true
    [[ "$expected" =~ ^[0-9a-f]{64}$ ]] || die "sha256 のファイルの形が違います。何も変えていません。"
    [ "$file_in_sum" = "$name" ] || die "sha256 のファイルが別のファイルの名前（${file_in_sum}）を指しています。何も変えていません。"
    actual="$("$php" -r 'echo hash_file("sha256", $argv[1]);' "${tmp}/${name}")"
    if [ "$actual" != "$expected" ]; then
        die "固まりの sha256 が合いません（届いたもの ${actual}、Release の値 ${expected}）。何も変えていません。"
    fi
    say "sha256 が合いました：${actual}"

    # 中身の名前に、外へ出るもの（/ で始まる・.. を含む）が無いこと。
    # 名前の一覧は一度ファイルに書き出してから読む。bash 4.2 は while の入力のリダイレクトが失敗しても set -e で止まらないので、
    # 読めた件数を数え、1件も読めなければ止める
    tar -tzf "${tmp}/${name}" > "${tmp}/entries"
    entries=0
    while IFS= read -r entry; do
        entries=$((entries + 1))
        case "$entry" in
            /* | .. | ../* | */../* | */..) die "固まりの中に、外を指す名前があります：${entry}。何も変えていません。" ;;
        esac
    done < "${tmp}/entries"
    [ "$entries" -gt 0 ] || die "固まりの中の名前を1件も読めませんでした。何も変えていません。"

    # ここから先で失敗したら、作りかけの版を消す（on_exit）
    building="$dest"
    mkdir "$dest"
    tar -xzf "${tmp}/${name}" --no-same-owner -C "$dest"
    if [ ! -f "${dest}/artisan" ] || [ ! -f "${dest}/public/index.php" ]; then
        die "固まりに artisan か public/index.php がありません。"
    fi

    # shared に結ぶ
    rm -rf "${dest}/storage" "${dest}/.env"
    ln -s ../../shared/storage "${dest}/storage"
    ln -s ../../shared/.env "${dest}/.env"

    # 権限：版の中はほかの人から読めない。版のフォルダは通り抜けだけ、public/ の中だけをほかの人も読める
    chmod -R u+rwX,go-rwx "$dest"
    chmod 701 "$dest"
    find "${dest}/public" -type d -exec chmod 705 {} +
    find "${dest}/public" -type f -exec chmod 604 {} +

    # Basic 認証の設定を、版の public/.htaccess の頭に足す
    [ -f "${dest}/public/.htaccess" ] || die "固まりに public/.htaccess がありません。"
    {
        cat "$auth"
        printf '\n'
        cat "${dest}/public/.htaccess"
    } > "${dest}/public/.htaccess.new"
    chmod 604 "${dest}/public/.htaccess.new"
    mv "${dest}/public/.htaccess.new" "${dest}/public/.htaccess"

    (
        cd "$dest"
        "$php" artisan migrate --force
        "$php" artisan optimize
    )

    previous="$(current_name)"
    switch_to "$tag"
    building=""

    if ! verify_current; then
        say "古い版は消していません。"
        exit 1
    fi
    prune_releases "$previous"
    say "置きました：${tag}"
}

rollback() {
    local cur prev="" name found=""
    take_lock
    cur="$(current_name)"
    load_releases
    [ "${#release_list[@]}" -gt 0 ] || die "${releases} に版が1つもありません。"
    for name in "${release_list[@]}"; do
        if [ "$name" = "$cur" ]; then
            found=1
            break
        fi
        prev="$name"
    done
    [ -n "$found" ] || die "今の版（${cur}）が ${releases} にありません。"
    [ -n "$prev" ] || die "今の版（${cur}）より前の版がありません。"
    switch_to "$prev"
    say "データベースのマイグレーションは戻していません（要るときは、人が判断して手で戻してください）。"
    verify_current
    say "戻しました：${cur} → ${prev}"
}

if [ "$#" -ne 1 ]; then
    say "使い方：deploy.sh <タグ（rYYYYMMDD-N）> | rollback | version" >&2
    exit 2
fi

show_version
case "$1" in
    version) ;;
    rollback) rollback ;;
    *) deploy "$1" ;;
esac
