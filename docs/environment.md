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

## 本番（2026-12-02、2-4b。2026-12-06、2-4c と 2026-12-11、3-3c と 2026-12-16、3-4a と 2026-12-19、3-4b と 2026-12-22、3-5a と 2026-12-24、3-5b1 と 2026-12-25、3-5b4 と 2026-12-26、3-5b2 と 2026-12-28、3-5b3 と 2026-12-29、3-5c で直した）

置いている版は `r20261229-1`（コミット `479d7dc`。2026-12-29）。サーバーにある版は、`r20261226-1`・`r20261227-1`・`r20261229-1` の3つ（2026-12-29 に `ls ~/relite/releases` で見た。置く手順は今の版を含めて3つを残し、古い版を消す。このとき `r20261225-1` を消した）。2-4b で手で置いた版 `7fe45fe` は、`r20261211-1` を置いたときの古い版の掃除で消えた。2026-12-11 に、deploy.sh の `migrate` が初めて本番の表を変えた（users に列 `temporary_password_issued_at` を1つ足した）。9-1 の公開まで、Basic 認証で閉じている。置き方は下の「置く手順」、経緯は `docs/decisions.md` の「2-4b サーバーに置く」と「2-4c デプロイの自動化」の項。

### サーバーの並び

```text
~/                                  アカウントのホーム（root の権限は無い）
├── web/                            公開の場所。初めから付いているドメイン（<LOLIPOP_DOMAIN>）が全体を公開する
│   └── relite → ~/relite/current/public
│                                   近道。新しいサブドメイン relite.ikshowcase.site の公開フォルダ（relite）
├── relite/                         701。アプリの置き場所（~/web の外）
│   ├── current → releases/<タグ>    今公開する版を指す近道
│   ├── releases/                   701
│   │   └── <タグ>/                  置いた版（置くたびに新しく作り、中身を全部置く。2-4b で手で置いた版は <コミット>）
│   │       ├── .env → shared/.env の近道
│   │       ├── storage → shared/storage の近道
│   │       └── public/             ほかの人も読める（Web のサーバーが読む）。.htaccess の頭に Basic 認証の設定を足す
│   └── shared/                     700。版をまたいで1つ
│       ├── .env                    600
│       └── storage/
└── relite-shared/                  サーバーにだけ置く。Basic 認証の設定（htaccess-auth）とパスワードのファイル（.htpasswd、bcrypt）、置く手順（deploy.sh）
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
- `APP_NAME=ReLite`（2026-12-05、2-4c。最初の置き換えの前に直した）
- `APP_LOCALE=ja`：画面の言語。`<html lang>` と、文節の折り返し（`word-break: auto-phrase`。Chrome では内容の言語が日本語のときだけ効く）に使う。本番のページの `<html lang>` は `ja`（2026-12-24 に人がブラウザで見た。2-4b で手で見た `about --only=environment` も `Locale ja`）。`config/app.php` の既定は `en` なので、本番の `.env` で `ja` にしている見込み（`.env` は読んでいない。推測：対話AI）

### PHP

- `/usr/local/bin/php8.5`（`/usr/local/php/8.5/bin/php` への近道）。PHP 8.5.13（cli、NTS）。新しいサブドメインは CGI 版。既定の `php` は無い（`which` で見つからない）。`php.ini` は変えていない（2026-12-01〜02 実測）
- 拡張：Laravel 13 が求める13個（ctype・curl・dom・fileinfo・filter・hash・mbstring・openssl・pcre・PDO・session・tokenizer・xml）と `pdo_mysql`・OPcache
- コマンドは `php8.5 artisan …` の形で動かす

### SSH

- 作業用の鍵でつなぐ。接続ポートは公式の頁にある専用の番号
- `authorized_keys` の行の頭の `restrict`・`command=` は効かない（2026-12-01 実測。付けた鍵でも、送ったコマンドが動いた）。CI はサーバーの鍵を持たない（2-4c。サーバーが Release から取りに行く形）
- **`admin:reset` を実際に使うときは、今も `ssh -t` を付ける**（端末が要るため）。付け忘れても、今の版は尋ねずに止まる：「端末が割り当てられていません。ssh に -t を付けて動かしてください。」「何も変えていません。」で終了コード 1（2026-12-06 実測。直しは `719386c`）
- **`admin:delete-user`（利用者を1人消す。3-4b）も `ssh -t` を付ける**（ログインID の打ち直しを尋ねるため）。サーバーで `cd ~/relite/current` の後に `php8.5 artisan admin:delete-user <ログインID>` と打つ。消す前に出すのは、相手のログインID と登録日（UTC の日付）だけで、表示の名前は出さない（名前は管理者の画面で、打つ前に見る）。ログインID をもう一度打って一致したときだけ消す。管理者は消せない。付け忘れると、尋ねずに止まる：「端末が割り当てられていません。ssh に -t を付けて動かしてください。」「何も消していません。」（2026-12-19、本番で見た）
- SSH で `client_global_hostkeys_prove_confirm: server gave bad signature for RSA key 0: incorrect signature` が出ることがある。手元の OpenSSH が、サーバーの持つほかの鍵の証明を確かめる段で出す知らせで、つなぐ先の確かめ（`known_hosts` の鍵）とは別の段。出ても、つなぐことはできた（2026-12-19。推測：対話AI。原因は確かめていない）

### サーバーで使えるコマンドの注意（2026-12-02）

- `sha256sum` は無い。ファイルの指紋は PHP の `hash_file('sha256', …)` で代える
- `composer` はある（`/usr/local/bin/composer`）。公式の一覧には書かれていない
- `node`・`npm` は見つからない
- シェルは bash 4.2.46、tar は GNU tar 1.26。SSH で入ったときの PATH は `/usr/local/bin:/usr/bin`（2026-12-05 実測）
- `mktemp`・`/dev/fd`・`/proc/self/fd` が無い。そのため、プロセス置換（`<(…)`・`>(…)`）は動かない。パイプ・コマンド置換（`$(…)`）・ヒアストリング（`<<<`）・ヒアドキュメントは動く。`/tmp` は 1777（2026-12-05 実測）
- bash 4.2 は、`set -e` があっても、複合コマンドのリダイレクトの失敗（`while … done < ファイル`、`{ … } > ファイル` など）では止まらない。bash 5 は止まる（2026-12-05〜06。Docker の bash 4.2 と本番の出力で確かめた）。手元の Sail と CI は bash 5 なので、テストではこの違いが見えない
- サーバーで動かすスクリプトは、ここにあると確かめたコマンドと書き方だけを使う。使う前に、サーバーで打って確かめる

### 置く手順（2026-12-05、2-4c）

1. 置くコミットを main に入れる（push して CI が緑）
2. 手元で、置くコミットに `rYYYYMMDD-N` のタグを付けて push する：`git tag r20261206-1 <コミット>`・`git push origin r20261206-1`。`scripts/release-tag.sh <タグ>` を使うと、この2と次の3（Release の run が終わるまで待ち、2つのジョブの結果を出す）を1回で行える。先に `scripts/release-tag.sh --dry-run <タグ>` で、打つ命令だけを見られる（2026-12-28）。`r20261229-1`（3-5c）で初めて本当に動かし、`--dry-run`・タグの push・Release の run が終わるまで待って2つのジョブの結果を出すところまで、期待どおりだった（2026-12-29）
3. GitHub の Release のワークフロー（`.github/workflows/release.yml`）が動く。build のジョブが、タグが main の上にあるかを確かめ、置くものの一覧だけを写し、固める前に確かめてから、`relite-<タグ>.tar.gz` と `relite-<タグ>.tar.gz.sha256` を作る。publish のジョブが Release を作って2つを載せる。2つのジョブが緑になったことを Actions の画面で見る（`scripts/release-tag.sh` を使ったときは、その出力の2つのジョブの結果でも見られる）
4. 人が SSH でサーバーに入り、`~/relite-shared/deploy.sh <タグ>` を打つ。手順が、自分の版と sha256 を表示してから、Release から2つを取ってきて sha256 を比べ、固まりの中の名前を確かめ、`releases/<タグ>/` に展開し、`shared` に結び、権限を付け、Basic 認証を足し、`migrate --force`・`optimize` をして、`current` を切り替える。その後、置いた後を確かめ（下の「置いた後の確かめ」）、通れば古い版を消す（外れたら消さない）。最後に「置きました：<タグ>」が出る
5. 切り替えの前に失敗したら、作りかけの版を消して止まる（`current` は変わらない）。同じタグの版が既にあれば、上書きせずに止まる

- **戻す**：`~/relite-shared/deploy.sh rollback`。`current` を、名前の順で1つ前の版に付け替え、置いた後の確かめをする。データベースのマイグレーションは戻さない（そう表示する）。戻した先の版の名前が画面に出る。続けてもう1回打つと、さらに1つ前に戻る
- **版を見る**：`~/relite-shared/deploy.sh version`。手順の版（今は `3（2026-12-05）`）と、サーバーに置いた手順のファイルの sha256 を表示する
- **残す版**：今の版を含めて3つ。切り替えの直前の版も消さないので、戻した後に置くと、一時的に3つを超えて残る（次に置いたときに3つに戻る）
- **手順を直したら**：サーバーに置き直し（`~/relite-shared/deploy.sh`）、`deploy.sh version` の sha256 が、リポジトリの `deploy/deploy.sh` の sha256 と同じかを照らす。手順の版の文字は、サーバーに置いた後で中身を変えたら上げる（置く前の直しでは上げない）
- **手元の zsh から `scp` で送るとき**：宛先を `"$U@$H:…"` と書くと、`$H:r` の `:r` が zsh の修飾（拡張子を取り除く）として読まれ、手元のコピーになる。変数は `"${U}@${H}:…"` と囲む（2026-12-05）
- 経緯：2-4b では、手元で固まりを作り、SSH の標準入力で運んで、手で置いた（下の「手で置いた手順」）。2-4c で、固まりを作るのを GitHub Actions に、置くのをサーバーの手順に移した

### 手で置いた手順（2026-12-02、2-4b。今は使わない）

1. 手元で固まりを作る：`git archive` で置くコミットを取り出す → `composer install --no-dev --prefer-dist --optimize-autoloader --no-interaction` → `npm ci`・`npm run build` → `node_modules/`・`tests/` を消す → 圧縮する
2. SSH の標準入力でサーバーに運び、指紋を PHP で比べる
3. `releases/<コミット>/` に展開する。初めての版では、`storage/` を `shared/storage/` に移し、`.env.example` を写した `shared/.env`（600）を書く。版の中には `.env` と `storage` の近道を置く。権限を付ける
4. （初めてのときだけ）本番の `.env` を書く。`php8.5 artisan key:generate --force`
5. `php8.5 artisan migrate --force` → `php8.5 artisan optimize`（設定・イベント・入口・画面のキャッシュ）→ `php8.5 artisan about --only=environment`
6. 版の `public/.htaccess` の頭に、`~/relite-shared/htaccess-auth` の中身を足す
7. `current` を新しい版に向ける（初めてのときは、`~/web/relite` を `~/relite/current/public` への近道にする）

- `optimize` は、入口（`routes/web.php`）と設定の中身を `bootstrap/cache/` に書き出す。本番は要求のたびに `web.php` を読まないので、入口や設定を変えたら、置くたびに `optimize` を動かす

### 置いた後の確かめ

- 置く手順が自動で行う（2-4c）：公開の URL がパスワード無しで 401 か。その版の `artisan about` で、環境が `production`・Debug が false か（名前も表示する）。外れたら件数と `deploy.sh rollback` の打ち方を知らせ、自分では戻さない
- 画面は人が見る：ブラウザのシークレットウィンドウで、Basic 認証 → ログインの画面 → ログインまで。ふつうのタブは Basic 認証を覚えていて、閉じていることが見えない（2026-12-05）
- 2-4b で手で見たもの（下の4行）
- `about --only=environment`：`production`・`Debug Mode OFF`・URL・PHP の版・Laravel の版・`Locale ja`・`Timezone UTC`
- 新しいサブドメインと `<LOLIPOP_DOMAIN>/relite/` が、パスワード無しで 401、ありでログインの画面が 200
- ブラウザで玄関とログインの画面（見た目つき）
- 初めてのときは、本番の管理者を作る：`admin:invitation-code` → ブラウザで登録（回復コードの画面）→ `admin:grant` → 管理者の画面
- 本番のログの時刻は UTC

## コードの構成

2026-12-29、3-5c の後の形（`git ls-files` で見た）。2-3 で、Laravel 13 の空のアプリに Inertia・React・TypeScript・Tailwind CSS・shadcn/ui を足した（スターターキットは使っていない）。その後、3-1〜3-4b で利用者と認証とプロフィールとアカウントを消すコマンド、2-4a〜2-4c で CI と置く手順、3-5a で見た目の決まりと外枠、3-5b1 で確かめの窓と部品を足す土台、3-5b4 で区画の部品と1つずつ送る形、3-5b2 で知らせの帯とアイコンだけのボタンと浮かぶ説明、3-5b3 で入力欄の土台と入力欄の案内の文、3-5c で暗い表示を足した。

### サーバーの側（Laravel）

- 入口：`routes/web.php`（画面への入口）、`routes/console.php`
- 処理（`app/Http/Controllers/`）
  - `Auth/`：登録（`RegisterController`）、ログインとログアウト（`LoginController`）、回復コードの画面（`RecoveryCodeController`）、回復コードでの再設定（`PasswordResetController`）、パスワードを変える（`PasswordChangeController`）
  - `Admin/`：管理者の画面（`AdminController`）、招待コードを作る（`InvitationCodeController`）、仮のパスワードを発行する（`TemporaryPasswordController`）
  - `DashboardController`：ログインの後の画面
  - `ProfileController`：プロフィールの画面、表示の名前を変える、共有ID を作り直す（3-4a）
- ミドルウェア（`app/Http/Middleware/`）：`HandleInertiaRequests`（全部の画面に渡すデータ。3-5b3 で、入力欄の案内の文 `inputHints` を足した。サーバーが規則の定数と `lang/ja/hints.php` から文を作る）、`RequirePasswordChange`（変更の強制の関所。web の組の全部の要求の前に挟み、許す一覧のほかは変える画面へ送る）。登録は `bootstrap/app.php`
- 入力の確かめ（`app/Http/Requests/Auth/`）：登録・ログイン・再設定・パスワードの変更（強制とふだん。ふだんは今のパスワードを照らす）。`app/Http/Requests/Profile/`：表示の名前の変更
- 入力の規則（`app/Rules/`。3-4a）：`PasswordPolicy`（パスワードの決まり。8〜72文字と使える文字。`AppServiceProvider` の `Password::defaults()` で、登録・再設定・変更の3か所に効かせる）、`PasswordCharacters`（空白を除く半角の英数字と記号だけ）、`DisplayName`（表示の名前。1〜50文字。登録とプロフィールで使う）、`LoginId`（ログインID。3〜30文字、半角の英小文字・数字・`_`・`-`。登録で使う。3-5b3 で `RegisterRequest` の直の規則から移した）。決まりの数は定数に置き、確かめの規則と案内の文が同じ定数を見る
- モデル（`app/Models/`）：`User`、`InvitationCode`
- 共通の処理（`app/Support/`）
  - `RandomCode`：小文字の英字と数字で、まだ使われていない値を作る（共有ID・招待コード・回復コード・仮のパスワード）
  - `RecoveryCode`：回復コードを作る・見せる形に区切る・入力をそろえる・ハッシュにする
  - `SecretCheck`：照らすときに、ログインID が無いことが、かかる時間から分からないようにする
  - `FailureLimiter`：ログイン・再設定・ふだんのパスワードの変更（今のパスワード）の失敗を数える。「ログインID｜IP」で5回、「IP だけ」で20回、最初の失敗から15分で戻る。回復コードでの再設定が済んだら、同じ IP のログインの数え（「ログインID｜IP」）を消す（3-4a）
  - `UserSessions`：ほかの端末のログインを切る（保存は呼ぶ側）
  - `Terminal`：コマンドの入力が端末につながっているかを答える（テストで差し替える）
  - `UserDeletion`：利用者を1人消す（3-4b）。1つのトランザクションで、その人のセッション → 使った招待コード → users の行の順に消す。管理者は、鍵を掛けて読み直した行で見て断る（`AdminCannotBeDeleted` を投げる）
  - `AdminCannotBeDeleted`：管理者を消そうとしたときの例外
- コマンド（`app/Console/Commands/`）：`admin:invitation-code`（`CreateInvitationCode`）、`admin:grant`（`GrantAdmin`）、`admin:reset`（`ResetAdminPassword`）、`admin:delete-user`（`DeleteUser`。3-4b）
- 判定：Gate の「admin」は `app/Providers/AppServiceProvider.php`（パスワードの決まりの登録も同じファイル）
- データベース：`database/migrations/`（users・sessions・cache・jobs・invitation_codes などの表と、3-3c で足した users の `temporary_password_issued_at` の列）
- 画面の言葉：`lang/ja/`（`auth.php`・`admin.php`・`profile.php`・`validation.php`。3-5b3 で、入力欄の案内の文の `hints.php` を足した）。操作ごとの成功と誤りの文と、案内の文の対応表は `docs/messages.md`（文を足す・変える・消すときは、表も直す）

### 画面の側（Inertia と React）

- 画面のページ：`resources/js/pages/`（`Welcome`・`Register`・`Login`・`RecoveryCode`・`PasswordReset`・`PasswordChange`・`Dashboard`・`Profile`・`Admin`）。ここにはページだけを置く（下のものは全部ページとして本番のビルドに入る。画面の側のテストは `tests/js/` に置く）。入口は `resources/js/app.tsx`、HTML の外側は `resources/views/app.blade.php`
- 画面の外枠（3-5a）：`resources/js/layouts/`（`index.ts` 振り分けの表 `PAGE_LAYOUTS` と `layoutFor`、`authenticated-layout.tsx` ログインの後の外枠と共通のヘッダー、`guest-layout.tsx` ログインの前の外枠、`brand-mark.tsx` 印）。`app.tsx` の `createInertiaApp({ layout })` で、ページの名前から選ぶ（表に無い名前はログインの前の外枠）。ページが自分で `layout` を持てば、そちらが先（後のボードの画面は、ログインの後の外枠とボードのヘッダーを入れ子に指定する）
- 見た目の決まり（3-5a）：`resources/css/app.css` の1か所。基礎の層（`--base-*`。値）と目的別の層（`--background`・`--primary`・`--success` など。基礎の層を指す）に分け、ページと部品は目的別の層の名前のクラスだけを使う。Tailwind の既定の色は外してある。3-5b2 で、知らせの帯の地と枠の目的の名前 `success-bg`・`success-border`（基礎の層の緑の 50・200 の段を指す）を足した。3-5b3 で、入力欄の案内の文の目的の名前 `hint`（基礎の層に足した `--base-gray-500` を指す。白い地との比 4.83:1。ラベルの `label` より薄い）を足し、ログインの前の箱の幅（`--container-panel`）を 420px から 520px にした（案内の文をラベルの横に1行で置くため）。3-5c で、暗い表示の塊（`.dark`）が目的別の層の全部の色の名前を持つ形にし（値はどれも基礎の層を指す。`color-scheme: dark` も付ける。そろっているかを `tests/js/theme-css.test.ts` が見る）、少し藍みのある明るい表示の画面の地を、灰の段と別の名前 `--base-indigo-wash` にし、主のボタンに乗せたときの地の目的の名前 `primary-hover`（両方の表示で藍の 700）を足した。入力欄の枠（`input`）は両方の表示で灰の 500、明るい表示の誤りの色（`destructive`）は赤の 700。部品に `dark:` の書き分けは書かない。`@theme` の名前の頭とクラスの頭の対応は、ファイルの頭の注釈にある
- 暗い表示（3-5c）：html の要素に `dark` の印が付くと、`app.css` の `.dark` の塊が目的別の層を書き換える（`@custom-variant dark (&:where(.dark, .dark *))`）。初めの表示は、`resources/views/app.blade.php` の head の、その場に書いた短い処理（`<script data-theme-init>`。`@vite` より前）が、描き始める前に決めて印を付ける：ブラウザの覚え（`localStorage` の鍵 `theme` に `dark` か `light`）があればそれ、無い・知らない値・読めないときは OS の設定（`prefers-color-scheme: dark`）。切り替えのボタンは `resources/js/components/theme-toggle.tsx`（`ThemeToggle`。アイコンだけのボタンで、ログインの後のヘッダーの名前とアバターの左）。決め方・印と覚えを同時に替える処理・ボタンの状態は `resources/js/lib/theme.ts`（`resolveInitialTheme`・`applyTheme`・`useTheme` など）。head の処理と `theme.ts` は鍵の名前と決め方を2か所に持ち、`tests/js/theme.test.ts` が blade から処理の文を取り出して、同じ答えになるかを見る。head の処理の位置は `tests/Feature/ThemeInitTest.php` が見る。ログインの前の画面には切り替えのボタンが無い（覚えか OS の設定に従う）
- フォント（3-5a）：英字は Inter（`@fontsource-variable/inter`。ビルドの出力に入り、同じサイトの `/build/assets/` から届く）、日本語は OS に入っている字。外のサービスからは読まない
- フォーカスの印（3-5a）：ブラウザの既定に任せる。部品で印を消したり、独自の輪を足したりしない
- 確かめの窓（3-5b1）：`resources/js/components/confirm-dialog.tsx`（`ConfirmDialog`。見出し・説明・進むの文字・進むときの処理・開くボタンの文字と形（`variant`・`disabled`）を受け取る。ボタンの並びと初めのフォーカスは部品が決める）と、`resources/js/components/ui/alert-dialog.tsx`（shadcn の道具で足し、色とフォーカスの印を決まりに合わせた）。取り消しにくい操作の前の確かめは、ブラウザの確かめの画面ではなくこれを使う（今は共有ID の作り直しと仮のパスワードの発行）
- `cn`（クラスをまとめる部品。3-5b1）：`resources/js/lib/utils.ts` で `cn/config` の `createCn` を使い、`@theme` で足した名前（字の大きさ・角・影・幅）を教える。`app.css` の `@theme` に名前を足したら、`utils.ts` の `THEME_EXTENSIONS` にも足す（そろっているかを `tests/js/cn.test.ts` が見る）。`'cn'`・`'cn/config'` を直に読むことは、`utils.ts` のほかでは ESLint の `no-restricted-imports` で禁じる（`eslint.config.js`）。部品は `cn` を `@/lib/utils` から読む
- 区画（3-5b4）：`resources/js/components/section.tsx`（`Section`。見出し・右の操作（要るときだけ）・中身を受け取る。区画の箱の形と頭の行（左に見出し、右に操作）はここだけで決め、ページは書かない。見出しを `aria-labelledby` で区画の名前として結ぶ。`className` は受け取らない）
- 1つの画面で1つずつ送る（3-5b4）：`resources/js/lib/use-visit-in-progress.ts`（`useVisitInProgress`。Inertia の送信の始まりと終わりの知らせ（`router.on('start')`・`router.on('finish')`）から、送っている途中かを返す。先読みは数えない）。送るボタンの `disabled` と、送る関数の頭（送っている間は何もしない）で使う（プロフィール・管理者の画面・パスワードを変える欄）。送る前の差し込みの処理（interceptor）は使っていない（投げると、終わりの知らせが来ずにボタンが止まったままになる。台帳「回収先が決まっていないもの」）
- 知らせ（3-5b2）：`resources/js/components/status-message.tsx`（`StatusMessage` と `useStatusMessage`。薄い緑の帯。形は2つで、その画面での操作の結果は約5秒で消える形（`message`。`useStatusMessage` の `show` で出す）、画面に移ってきたときの知らせは消えない形（`text`）。どちらも `role="status"` の置き場所を初めから置き、中身だけを変える）。プロフィール・ログイン・管理者の画面で使う
- アイコンだけのボタン（3-5b2）：`resources/js/components/icon-button.tsx`（`IconButton`。読み上げの名前（「対象＋動詞」）・浮かぶ説明（短い動詞）・アイコン・押したときの処理を受け取る。大きさは `icon` の段の 40px、形は ghost。浮かぶ説明は、マウスを乗せてから 200ms で、キーボードで移ったときはすぐ出る。待ち時間を配る `TooltipProvider` はこの部品の中に置く（待ち時間は渡さず、`TooltipProvider` の既定に任せる。3-5c）。操作する相手の要素の id を `controlsId` で受け取り、`aria-controls` に渡す（3-5b3。パスワードの目のボタンが入力欄を指す））と、`resources/js/components/ui/tooltip.tsx`（shadcn の tooltip。3-5b1 の足し方で足し、道具は button を書かなかった。`cn` の読み方を `@/lib/utils` にし、矢印の2つのクラスを人が直した。3-5c で、待ち時間の定数 `TOOLTIP_DELAY_MS`（200ms）を `icon-button.tsx` からここへ移し、`TooltipProvider` の既定の待ち時間にした。既定を 0 に戻すと、待ち時間のテストが落ちる）
- 入力欄（3-5b3）：土台は `resources/js/components/field-frame.tsx`（`FieldFrame`）。ラベル・案内の文・誤りの文と、それらを入力欄につなぐこと（`aria-describedby` に、在るものだけを「案内の文 → 誤りの文」の順で入れる。誤りがあれば `aria-invalid`）をここだけで決める。入力欄は描く関数（`children`）で受け取り、土台が作ったつなぎ（id・name・`aria-describedby`・`aria-invalid`）を渡す。`Field`（`field.tsx`）と `PasswordField`（`password-field.tsx`。目のボタンつき）は、その上に入力欄だけを置く薄い部品で、使う側から受け取る入力欄の属性は `FieldInputProps` の `value`・`onChange`・`autoComplete` の3つ（ほかを渡すと型の検査で落ちる）。入力欄の字は 15px（`INPUT_CLASS`）。案内の文はラベルの横に、括弧を付けずに案内の色（`text-hint`）で出す（ラベルの要素の外。ラベルの行は折り返せる）。案内の文は共有データ `inputHints` から画面が受け取って `hint` で渡し、画面には決まりの数を書かない
- id の決まり（3-5b3）：入力欄の id は、画面が書く、サーバーの欄の名前と同じもの（例 `login_id`）。この1つを、ラベルと入力欄を結ぶ（`htmlFor`）・送るときの名前（`name`）・誤りの鍵（`errors.login_id`）に使う。案内の文と誤りの文の id（`<欄のid>-hint`・`<欄のid>-error`）は、土台だけが欄の id から作り、画面は書かない。区画の見出しの id は、これとは別に React の `useId` で作る。表は `field-frame.tsx` の頭の注釈にある
- コピー（3-5b2）：`resources/js/components/copy-button.tsx`（`CopyButton`。コピーする文字と「何をコピーするか」を受け取り、アイコンだけのボタンで出す。読み上げの名前は「〇〇をコピー」。できたら約2秒 ✓ と見えない「コピーしました。」、できなければ目に見える赤い文）と、`resources/js/components/copyable-value.tsx`（`CopyableValue`。値を枠の中に等幅で入れ、右にコピーのボタンを置く。値の枠には読み上げの名前を付けない）。回復コード・共有ID・招待コード・仮のパスワードの4か所で使う
- 画面の部品：`resources/js/components/`（`field.tsx`・`password-field.tsx`・`copy-button.tsx`。3-4a で `password-change-form.tsx` パスワードを変える欄（強制の画面とプロフィールの画面で使う）・`avatar.tsx` アバターの器（今は頭の1文字）・`avatar-menu.tsx` アバターのメニュー（プロフィール・管理者の画面・ログアウト。3-5c で、器に浮かぶ説明「アカウント」を付けた。浮かぶ説明の Trigger の中にメニューの Trigger を重ねた1つのボタンで、メニューが開いている間は浮かぶ説明を出さない）・`status-message.tsx` 知らせの帯（3-5b2 から、約5秒で消える形と、消えない形の2つ）。3-5b1 で `confirm-dialog.tsx` 確かめの窓。3-5b4 で `section.tsx` 区画の部品。3-5b2 で `icon-button.tsx` アイコンだけのボタン・`copyable-value.tsx` 値の枠とコピーのボタン。3-5b3 で `field-frame.tsx` 入力欄の土台。3-5c で `theme-toggle.tsx` 表示の切り替えのボタン）、`resources/js/components/ui/`（shadcn/ui の部品。ボタン（3-5a で大きさ・色・フォーカスの印を手で書き換えた。3-5b2 で `icon` の段を 40px、`icon-lg` を 44px に）と、確かめの窓の alert-dialog（3-5b1）と、浮かぶ説明の tooltip（3-5b2））
- 画面の小さな処理：`resources/js/lib/`（`clipboard.ts` コピーする、`ime.ts` 変換を確定する Enter で送らない、`use-password-visibility.ts` パスワードを見せるか隠すか、`theme.ts` 表示の決め方と切り替え（3-5c）、`utils.ts`）
- 型：`resources/js/types/index.ts`（全部の画面に渡すデータの型）

### テスト

- サーバーの側：`tests/Feature/`（PHPUnit）。置く手順のテストは `tests/Feature/Deploy/`
- 画面の側：`tests/js/`（Vitest と React Testing Library）。`tests/js/support/inertia-visit.ts` は、Inertia と同じ形の送信の始まりと終わりの知らせ（`inertia:start`・`inertia:finish`）をテストから出す道具（3-5b4。名前に `.test.` が無いので、テストとしては読まれない）

### CI と置く手順

- `.github/workflows/ci.yml`：`main` への push と PR で動く。`ci` のジョブ（型・書き方・Larastan・ビルド・テストなど）と `audit` のジョブ（部品の監査。lock のファイルだけを読む）が、同時に動く（3-3c で分けた）
- `.github/workflows/release.yml`：`r` で始まるタグの push で動き、固まりと sha256 を GitHub の Release に載せる（2-4c）
- `deploy/release/`：Release のジョブが使う手順（`check-tag.sh` タグの確かめ、`assemble.sh` 置くものだけを写す、`check-bundle.sh` 固める前の確かめ、`pack.sh` 固めて sha256 を作る）
- `deploy/deploy.sh`：サーバーで人が打つ、置く・戻す手順（サーバーには手で写して置く。上の「置く手順」）
- `scripts/`：決まった手順のスクリプト（2026-12-28。3-5b の後、3-5c の前に作った。どれも bash で、終わりの値で通ったか落ちたかを返す。判断の要らない手順を、毎回同じに動かすため）
  - `precheck.sh`（事前確認。Claude Code が回す）：ブランチ・先頭のコミット・作業ツリーの変更の行数と一覧を出す。見込みのコミット（短いハッシュ）と行数を渡すと、それぞれ「合う／違う」を出し、違えば 0 以外で終わる
  - `check-all.sh`（検査一式。Claude Code が回す）：Sail の中で、PHPUnit・Vitest・Pint（確かめだけ）・Larastan・型の検査・ESLint・Prettier（確かめだけ）・ビルド・3つの監査（CI の `audit` のジョブと同じ命令）の11を順に回し、1つずつ結果と件数を出し、最後に一覧の表を出す。落ちたものがあっても最後まで回し、落ちたものは出力の末尾だけを出す
  - `scan-docs.sh`（docs の走査。Claude Code が回す）：`docs/` の差分（基準のコミットから先頭まで、または作業ツリー）の足した行を、語の一覧の語と、IPv4 の形と、ホームのパスの形で探し、当たった行をファイルと行で出す。語の一覧は公開しない所（手引きの写し）に置き、リポジトリには入れない。一覧が無ければ止まる。当たった行がまずいかは判定せず、目で見る
  - `release-tag.sh`（タグと Release。人が手元で打つ）：タグの形を確かめ、手元の main が origin の main と同じで作業ツリーに変更が無いことを確かめてから、main の先頭にタグを付けて push し、Release のワークフローの run が終わるまで待って、2つのジョブの結果を出す。`--dry-run` で、打つ命令を出すだけにできる。サーバーには触れない（上の「置く手順」の2と3）

### 手元の環境と設定

- 手元で動かす環境：`compose.yaml`（Sail。PHP 8.5 と MySQL 8.4）。テストは MySQL の `testing` のデータベースで動く（`phpunit.xml`）
- 設定のファイル：`vite.config.ts`（ビルド）、`vitest.config.ts`（画面の側のテスト）、`tsconfig.json`（型）、`eslint.config.js`・`.prettierrc`（書き方）、`phpstan.neon`（Larastan）、`components.json`（shadcn/ui）
- shadcn の部品の足し方（3-5b1）：作業ツリーに変更が無い状態で `./vendor/bin/sail npx shadcn@4.23.1 add <名前>` を打つ。`-o`（上書き）は付けない。道具が `ui/button.tsx` の上書きを尋ねたら no を選ぶ（答えを渡さないと、何も書かずに終わる）。後に `git diff --stat` で `ui/button.tsx` に差分が無いことを見る（出たら `git restore` で戻す）。足した部品の `import { cn } from 'cn'` は `@/lib/utils` に書き換える（書き換えないと ESLint が止める）。足した部品の色とフォーカスの印は、見た目の決まりに合わせる（既定の色の名前と `outline-none` を探す）
- 手元の開発でも、Inertia のサーバーの側で画面を描く機能（SSR）は止めている（`.env` の `INERTIA_SSR_ENABLED=false`）。本番で使わないため
