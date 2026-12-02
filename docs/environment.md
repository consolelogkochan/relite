# 環境と構成

- **用途**：環境と、コードの構成の今の状態の一覧。変わったら書き換える（経緯は `docs/decisions.md` に書く）。育って大きくなったら、コードの構成を別のファイルに分ける
- **書かないもの**：アカウントや鍵の守り方、サーバーの IP アドレスやアカウントの ID などの伏せる値、個人の名前。このファイルは公開される

## 環境

- 公開する先：ロリポップのスタンダードプラン（2026-11-30 の更新から。2026-12-01 の点検で人が確かめた）
- PHP：選べる版は 8.3・8.4・8.5（サーバーによって異なり、ドメインごとに選ぶ）
- データベース：MySQL 8.4
- SSH：使える（スタンダード以上）。root の権限は無い
- cron：10件まで、最短1分毎
- `node`・`npm`・`composer`：SSH で使えるコマンドの公式の一覧に無い（`git` と `php` はある）。実際のサーバーには `composer` があり、`node`・`npm` は見つからなかった（2026-12-02。下の「本番」の節）
- 出典と読んだ日は `docs/decisions.md` の「2-1 サーバーの選定」の項
- 使う技術（決めた。コードはまだ無い）：Laravel 13、Inertia（v3）、React 19、TypeScript、Tailwind CSS 4、shadcn/ui。本番のデータベースは MySQL 8.4。外の AI の入口のログインは Sanctum のトークン
- 使う技術の出典と理由は `docs/decisions.md` の「2-2 技術の選定」の項

## 本番（2026-12-02、2-4b）

置いている版は `7fe45fe`（`main` はその後に進んでいる。`docs/decisions.md` の「2-4b サーバーに置く」の項）。9-1 の公開まで、Basic 認証で閉じている。

### サーバーの並び

```text
~/                                  アカウントのホーム（root の権限は無い）
├── web/                            公開の場所。初めから付いているドメイン（<LOLIPOP_DOMAIN>）が全体を公開する
│   └── relite → ~/relite/current/public
│                                   近道。新しいサブドメイン relite.ikshowcase.site の公開フォルダ（relite）
├── relite/                         701。アプリの置き場所（~/web の外）
│   ├── current → releases/<コミット>   今公開する版を指す近道
│   ├── releases/                   701
│   │   └── <コミット>/              置いた版（置くたびに新しく作り、中身を全部置く）
│   │       ├── .env → shared/.env の近道
│   │       ├── storage → shared/storage の近道
│   │       └── public/             ほかの人も読める（Web のサーバーが読む）。.htaccess の頭に Basic 認証の設定を足す
│   └── shared/                     700。版をまたいで1つ
│       ├── .env                    600
│       └── storage/
└── relite-shared/                  サーバーにだけ置く。Basic 認証の設定（htaccess-auth）とパスワードのファイル（.htpasswd、bcrypt）
```

- 版の中は、ほかの人から読めない。Web のサーバーが通る通り抜けの権限と、`public/` の中だけを読める権限を付けている
- 管理画面が作ったサブドメインのフォルダ（`~/web/relite`）は、消して近道に置き換えた。Web のサーバーは `~/web` の中の近道を辿る（2026-12-01 実測）

### 守りの層

1. **置き場所**：アプリを `~/web` の外に置く。初めから付いているドメインは `~/web` 全体を公開するので、`~/web` の中に置いたものは、`.` で始まらない限り URL で届く。外に置けば、`public/` のほかはどの URL からも届かない
2. **Basic 認証**：版の `public/.htaccess` に掛ける。新しいサブドメインと `<LOLIPOP_DOMAIN>/relite/` の2つの道の両方に効く（どちらもパスワード無しで 401。2026-12-02 実測）。設定とパスワードはリポジトリに入れない
3. **権限**：`.env` は 600。CGI 版の PHP は持ち主の権限で動き、600 でも読めた（ログインの画面が 200 で、データベースにつながっている。2026-12-02 実測）
4. **サーバーの側の決まり**：外から `.` で始まるファイルを求めると 403 になる。公式の記述は無いので、頼り切らない
5. **SSH**：作業用の鍵でつなぐ（ロリポップの SSH はパスワードでもつなげる）。`authorized_keys` の `restrict`・`command=` は効かない（下）

### 本番の `.env` の決まり（値は書かない。値はサーバーの `.env` にだけある）

- `APP_ENV=production`、`APP_DEBUG=false`、`APP_URL` は新しいサブドメインの https の住所
- `APP_KEY` は本番だけの値をサーバーの上で作った（`key:generate --force`）
- `DB_*` はロリポップで作ったデータベース（MySQL 8.4）の値
- `SESSION_DRIVER=database`・`SESSION_ENCRYPT=true`（3-3a）
- `LOG_LEVEL=warning`、`MAIL_MAILER=log`
- `APP_NAME` は未定（本番では `Laravel` のまま。台帳「2-4 最小の公開」の「`APP_NAME`」）

### PHP

- `/usr/local/bin/php8.5`（`/usr/local/php/8.5/bin/php` への近道）。PHP 8.5.13（cli、NTS）。新しいサブドメインは CGI 版。既定の `php` は無い（`which` で見つからない）。`php.ini` は変えていない（2026-12-01〜02 実測）
- 拡張：Laravel 13 が求める13個（ctype・curl・dom・fileinfo・filter・hash・mbstring・openssl・pcre・PDO・session・tokenizer・xml）と `pdo_mysql`・OPcache
- コマンドは `php8.5 artisan …` の形で動かす

### SSH

- 作業用の鍵でつなぐ。接続ポートは公式の頁にある専用の番号
- `authorized_keys` の行の頭の `restrict`・`command=` は効かない（2026-12-01 実測。付けた鍵でも、送ったコマンドが動いた）。CI の鍵の形は 2-4c で決める
- **`admin:reset` は、2-4c で直しを置くまで、必ず `ssh -t` で動かす。** 置いている版では、端末が割り当てられないと、打ったパスワードを隠さずに尋ねる（2026-12-02 実測。直しは `719386c`）

### サーバーで使えるコマンドの注意（2026-12-02）

- `sha256sum` は無い。ファイルの指紋は PHP の `hash_file('sha256', …)` で代える
- `composer` はある（`/usr/local/bin/composer`）。公式の一覧には書かれていない
- `node`・`npm` は見つからない

### 手で置いた手順（2026-12-02。2-4c で自動にする）

1. 手元で固まりを作る：`git archive` で置くコミットを取り出す → `composer install --no-dev --prefer-dist --optimize-autoloader --no-interaction` → `npm ci`・`npm run build` → `node_modules/`・`tests/` を消す → 圧縮する
2. SSH の標準入力でサーバーに運び、指紋を PHP で比べる
3. `releases/<コミット>/` に展開する。初めての版では、`storage/` を `shared/storage/` に移し、`.env.example` を写した `shared/.env`（600）を書く。版の中には `.env` と `storage` の近道を置く。権限を付ける
4. （初めてのときだけ）本番の `.env` を書く。`php8.5 artisan key:generate --force`
5. `php8.5 artisan migrate --force` → `php8.5 artisan optimize`（設定・イベント・入口・画面のキャッシュ）→ `php8.5 artisan about --only=environment`
6. 版の `public/.htaccess` の頭に、`~/relite-shared/htaccess-auth` の中身を足す
7. `current` を新しい版に向ける（初めてのときは、`~/web/relite` を `~/relite/current/public` への近道にする）

- `optimize` は、入口（`routes/web.php`）と設定の中身を `bootstrap/cache/` に書き出す。本番は要求のたびに `web.php` を読まないので、入口や設定を変えたら、置くたびに `optimize` を動かす

### 置いた後の確かめ

- `about --only=environment`：`production`・`Debug Mode OFF`・URL・PHP の版・Laravel の版・`Locale ja`・`Timezone UTC`
- 新しいサブドメインと `<LOLIPOP_DOMAIN>/relite/` が、パスワード無しで 401、ありでログインの画面が 200
- ブラウザで玄関とログインの画面（見た目つき）
- 初めてのときは、本番の管理者を作る：`admin:invitation-code` → ブラウザで登録（回復コードの画面）→ `admin:grant` → 管理者の画面
- 本番のログの時刻は UTC

## コードの構成

中身の無いアプリ（2026-11-23、2-3）。Laravel 13 の空のアプリに、Inertia・React・TypeScript・Tailwind CSS・shadcn/ui を足した（スターターキットは使っていない）。

- 画面のページ：`resources/js/pages/`（Inertia の画面。今は `Welcome.tsx` だけ）。ここにはページだけを置く（下のものは全部ページとして本番のビルドに入る。画面の側のテストは `tests/js/` に置く）。入口は `resources/js/app.tsx`、外枠は `resources/views/app.blade.php`
- 画面の部品：`resources/js/components/ui/`（shadcn/ui の部品。今はボタンだけ）、`resources/js/lib/`
- 画面への入口：`routes/web.php`
- テスト：サーバーの側は `tests/Feature/`（PHPUnit）、画面の側は `tests/js/`（Vitest と React Testing Library）
- 手元で動かす環境：`compose.yaml`（Sail。PHP 8.5 と MySQL 8.4）。テストは MySQL の `testing` のデータベースで動く（`phpunit.xml`）
- 設定のファイル：`vite.config.ts`（ビルド）、`vitest.config.ts`（画面の側のテスト）、`tsconfig.json`（型）、`eslint.config.js`・`.prettierrc`（書き方）、`phpstan.neon`（Larastan）、`components.json`（shadcn/ui）
- 手元の開発でも、Inertia のサーバーの側で画面を描く機能（SSR）は止めている（`.env` の `INERTIA_SSR_ENABLED=false`）。本番で使わないため
