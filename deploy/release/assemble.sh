#!/usr/bin/env bash
# 置くものの一覧だけを、空のフォルダに写す（足し算。一覧に無いものは入らない）。
# 使い方：assemble.sh <作ったリポジトリのフォルダ> <空の写し先>
# 一覧を変えたら、check-bundle.sh の一番上の一覧も同じに直す。
set -euo pipefail

if [ "$#" -ne 2 ]; then
    echo "使い方：assemble.sh <作ったリポジトリのフォルダ> <空の写し先>" >&2
    exit 2
fi

src="$1"
dest="$2"

if [ ! -d "$src" ]; then
    echo "写す元が見つかりません：${src}" >&2
    exit 1
fi
mkdir -p "$dest"
if [ -n "$(ls -A "$dest")" ]; then
    echo "写し先が空ではありません：${dest}" >&2
    exit 1
fi
src="$(cd "$src" && pwd)"
dest="$(cd "$dest" && pwd)"

# そのまま写すもの
for dir in app config database lang public routes vendor; do
    cp -R "${src}/${dir}" "${dest}/${dir}"
done
mkdir -p "${dest}/resources"
cp -R "${src}/resources/views" "${dest}/resources/views"
for file in artisan composer.json composer.lock; do
    cp "${src}/${file}" "${dest}/${file}"
done

# bootstrap：cache/ の中は、composer install が作る部品の一覧（packages.php・services.php）だけ。
# 設定や入口のキャッシュは、サーバーの上で optimize が作る
mkdir -p "${dest}/bootstrap/cache"
for file in "${src}"/bootstrap/*; do
    if [ -f "$file" ]; then
        cp "$file" "${dest}/bootstrap/"
    fi
done
for file in .gitignore packages.php services.php; do
    if [ -f "${src}/bootstrap/cache/${file}" ]; then
        cp "${src}/bootstrap/cache/${file}" "${dest}/bootstrap/cache/${file}"
    fi
done

# storage：フォルダの並びと .gitignore だけ（サーバーでは shared/storage への近道に置き換わる）
(
    cd "$src"
    find storage -type d -print0 | while IFS= read -r -d '' d; do
        mkdir -p "${dest}/${d}"
    done
    find storage -type f -name .gitignore -print0 | while IFS= read -r -d '' f; do
        cp "$f" "${dest}/${f}"
    done
)
