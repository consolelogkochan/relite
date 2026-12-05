#!/usr/bin/env bash
# 固める前の確かめ。写したフォルダが、置くものの一覧だけで、秘密の値や開発の部品が紛れていないことを見る。
# 使い方：check-bundle.sh <写したフォルダ>
# 外れたものを全部出してから、1つでもあれば 1 で終わる。
set -euo pipefail

if [ "$#" -ne 1 ]; then
    echo "使い方：check-bundle.sh <写したフォルダ>" >&2
    exit 2
fi

dir="$1"
if [ ! -d "$dir" ]; then
    echo "フォルダが見つかりません：${dir}" >&2
    exit 1
fi
cd "$dir"

failures=0
fail() {
    echo "固める前の確かめ：$1" >&2
    failures=$((failures + 1))
}

# 一番上は、置くものの一覧だけ（assemble.sh の一覧と同じ）
allowed=" app artisan bootstrap composer.json composer.lock config database lang public resources routes storage vendor "
for entry in * .[!.]* ..?*; do
    [ -e "$entry" ] || [ -L "$entry" ] || continue
    case "$allowed" in
        *" ${entry} "*) ;;
        *) fail "一覧に無いものが一番上にある：${entry}" ;;
    esac
done
if [ -d resources ]; then
    for entry in resources/* resources/.[!.]* resources/..?*; do
        [ -e "$entry" ] || [ -L "$entry" ] || continue
        [ "$entry" = resources/views ] || fail "resources/ の下に views のほかのものがある：${entry}"
    done
fi

# 秘密の値を持つファイルの形
while IFS= read -r -d '' f; do
    fail ".env で始まる名前のファイルがある：${f}"
done < <(find . -name '.env*' -print0)
while IFS= read -r -d '' f; do
    fail "鍵のファイルの形のものがある：${f}"
done < <(find . \( -name '*.pem' -o -name '*.key' -o -name '*.p12' -o -name '*.pfx' \
    -o -name 'id_rsa*' -o -name 'id_ed25519*' -o -name 'id_ecdsa*' -o -name 'id_dsa*' \) -print0)

# 開発のためのもの
[ ! -e tests ] || fail "tests/ がある"
while IFS= read -r -d '' f; do
    fail "node_modules/ がある：${f}"
done < <(find . -type d -name node_modules -print0)

# storage/ の下は、フォルダの並びと .gitignore だけ
if [ -d storage ]; then
    while IFS= read -r -d '' f; do
        fail "storage/ の下に .gitignore のほかのファイルがある：${f}"
    done < <(find storage ! -type d ! -name .gitignore -print0)
fi

# vendor/ は --no-dev で入れたもの
if [ -f vendor/composer/installed.json ]; then
    if ! php -r '$j = json_decode((string) file_get_contents($argv[1]), true); exit(is_array($j) && ($j["dev"] ?? null) === false ? 0 : 1);' vendor/composer/installed.json; then
        fail "vendor/composer/installed.json の dev が false ではない（--no-dev で入れていない）"
    fi
else
    fail "vendor/composer/installed.json が無い"
fi
if [ -f composer.json ]; then
    while IFS= read -r name; do
        [ -n "$name" ] || continue
        if [ -d "vendor/${name}" ]; then
            fail "require-dev の部品のフォルダがある：vendor/${name}"
        fi
    done < <(php -r '$j = json_decode((string) file_get_contents($argv[1]), true); foreach (array_keys(is_array($j) ? ($j["require-dev"] ?? []) : []) as $n) { echo $n, "\n"; }' composer.json)
else
    fail "composer.json が無い"
fi

# 画面のビルドの結果
[ -f public/build/manifest.json ] || fail "public/build/manifest.json が無い（画面のビルドの結果が入っていない）"
[ ! -e public/hot ] || fail "public/hot がある（開発用のサーバーを指す印）"

if [ "$failures" -gt 0 ]; then
    echo "固める前の確かめで ${failures} 件外れました。固めません。" >&2
    exit 1
fi
echo "固める前の確かめ：すべて通りました。"
