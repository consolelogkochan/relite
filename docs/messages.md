# 文の対応表

- **用途**：操作ごとに、うまくいったときと誤りのときに画面に出る文の一覧。文の鍵（`lang/ja/`）、文、出る所、出す部品を1か所で見渡す。文は `lang/ja/` の4つのファイル（`auth.php`・`validation.php`・`profile.php`・`admin.php`）と案内の `hints.php` に分かれているので、操作ごとの見渡しはこの表で持つ
- **保ち方**：文（成功・誤り・案内）を足す・変える・消すときは、この表も直す（`docs/review-criteria.md` の基準の1行と組）。コードに直に書いた文も「直書き」として載せる
- **書かないもの**：アカウントや鍵の守り方、サーバーの IP アドレスやアカウントの ID などの伏せる値、個人の名前。このファイルは公開される
- 2026-12-28、3-5b3 の後の形（2026-12-29、3-5c で「ボタンの名前と浮かぶ説明」の節を足した）。作った経緯は `docs/decisions.md` の「3-5b3 入力欄と値の案内」の項

## 読み方

- 「出す部品」の `Field`・`PasswordField` は、入力欄の土台 `FieldFrame`（`resources/js/components/field-frame.tsx`）の誤りの文（入力欄の下。id は `<欄のid>-error`）。`StatusMessage` は知らせの帯（`resources/js/components/status-message.tsx`）
- 確かめの誤りの文は、欄ごとに最初の1つだけが画面に届く（inertia-laravel 3.7.0 の既定。`withAllErrors` が false）
- `:attribute` は `validation.php` の `attributes` の名前（ログインID・表示の名前など）に、`:min`・`:max`・`:minutes` は数に置き換わる

## 操作ごとの成功と誤りの文

| 操作 | 成功／誤り | 文の鍵 | 文 | 出る所 | 出す部品 |
| --- | --- | --- | --- | --- | --- |
| ログイン | 成功 | — | （文は無い。ダッシュボードへ移る） | — | — |
| ログイン | 誤り | `auth.failed` | ログインIDかパスワードが違います。 | ログインの画面、ログインID の欄の下 | `Field` |
| ログイン | 誤り | `auth.throttle` | ログインの失敗が続きました。:minutes分後にもう一度お試しください。 | ログインID の欄の下 | `Field` |
| ログイン | 誤り | `validation.required`（login_id・password） | :attributeを入れてください。 | それぞれの欄の下 | `Field`・`PasswordField` |
| ログイン | 誤り | `validation.string`（login_id・password） | :attributeは文字で入れてください。 | それぞれの欄の下（画面からは起きない） | `Field`・`PasswordField` |
| ログイン | 誤り | `validation.boolean`（remember） | :attributeは、はいかいいえで選んでください。 | **出る所が無い**（ログインしたままにするの欄は `Field` ではなく、`errors.remember` を出していない。画面からは起きない） | — |
| 登録 | 成功 | — | （文は無い。回復コードの画面へ移る） | 回復コードの画面 | `RecoveryCode` のページ |
| 登録 | 誤り | `validation.custom.invitation_code.exists` | この招待コードは使えません。 | 登録の画面、招待コードの欄の下。ふつうの道（無い・使われたコード）と、同じコードで同時に登録したときの最後の関所（`RegisterController`）の両方 | `Field` |
| 登録 | 誤り | `validation.required`・`validation.string`（全部の欄） | :attributeを入れてください。など | それぞれの欄の下 | `Field`・`PasswordField` |
| 登録 | 誤り | `validation.min.string`・`validation.max.string`（login_id） | ログインIDは3文字以上で入れてください。／30文字以内で入れてください。 | ログインID の欄の下 | `Field` |
| 登録 | 誤り | `validation.custom.login_id.regex` | ログインIDは、半角の英小文字・数字・_・-で入れてください。 | ログインID の欄の下 | `Field` |
| 登録 | 誤り | `validation.custom.login_id.unique` | このログインIDはもう使われています。 | ログインID の欄の下（ほぼ同時の登録では `RegisterController` も同じ鍵） | `Field` |
| 登録 | 誤り | `validation.max.string`（name） | 表示の名前は50文字以内で入れてください。 | 表示の名前の欄の下 | `Field` |
| 登録 | 誤り | `validation.min.string`・`validation.max.string`（password） | パスワードは8文字以上で入れてください。／72文字以内で入れてください。 | パスワードの欄の下 | `PasswordField` |
| 登録 | 誤り | `auth.password_characters` | パスワードに使えるのは、半角の英数字と記号です（空白は使えません）。 | パスワードの欄の下 | `PasswordField` |
| 登録 | 誤り | `validation.confirmed` | パスワードが確認の欄と一致しません。 | **パスワードの欄の下**（確認の欄の下ではない。Laravel の confirmed は確かめる欄の側に付く） | `PasswordField` |
| 登録 | 誤り | （無い） | 送信の回数の制限（`throttle:6,1`）を越えたときの 429 | **日本語の文が無い**（画面でどう見えるかは見ていない。`docs/ledger.md` の「4-2」の「サーバーの例外と通信の切断の扱い」） | — |
| パスワードの再設定 | 成功 | — | （文は無い。回復コードの画面へ移る） | 回復コードの画面 | `RecoveryCode` のページ |
| パスワードの再設定 | 誤り | `auth.reset_failed` | ログインIDか回復コードが違います。 | 再設定の画面、ログインID の欄の下 | `Field` |
| パスワードの再設定 | 誤り | `auth.reset_throttle` | 再設定の失敗が続きました。:minutes分後にもう一度お試しください。 | ログインID の欄の下 | `Field` |
| パスワードの再設定 | 誤り | `validation.required`・`validation.string`・`validation.max.string`（recovery_code は64文字まで） | 回復コードは64文字以内で入れてください。など | それぞれの欄の下 | `Field`・`PasswordField` |
| パスワードの再設定 | 誤り | パスワードの規則（登録と同じ4つ：`min.string`・`max.string`・`auth.password_characters`・`confirmed`） | 登録と同じ | 新しいパスワードの欄の下 | `PasswordField` |
| 回復コードの画面 | 成功 | `auth.reset_done` | パスワードを再設定しました。新しいパスワードでログインしてください。 | 再設定の後、リンクでログインの画面に移ったとき、ログインの画面の見出しの下（消えない帯） | `StatusMessage`（`text`） |
| 回復コードの画面 | — | 直書き | 次へ／ログインの画面へ（リンクの文字。`RecoveryCodeController`） | 回復コードの画面のリンク | `RecoveryCode` のページ |
| パスワードの変更（強制・プロフィール） | 成功 | — | （文は無い。回復コードの画面へ移る） | 回復コードの画面 | `RecoveryCode` のページ |
| パスワードの変更（強制・プロフィール） | 誤り | パスワードの規則（登録と同じ4つ） | 登録と同じ | 新しいパスワードの欄の下 | `PasswordField` |
| パスワードの変更（強制） | 誤り | `auth.password_same_as_temporary` | 仮のパスワードと同じパスワードにはできません。 | 新しいパスワードの欄の下 | `PasswordField` |
| パスワードの変更（プロフィール） | 誤り | `auth.password_same_as_current` | 今のパスワードと同じパスワードにはできません。 | 新しいパスワードの欄の下 | `PasswordField` |
| パスワードの変更（プロフィール） | 誤り | `auth.current_password_wrong` | 今のパスワードが違います。 | 今のパスワードの欄の下 | `PasswordField` |
| パスワードの変更（プロフィール） | 誤り | `auth.password_change_throttle` | 今のパスワードの間違いが続きました。:minutes分後にもう一度お試しください。 | 今のパスワードの欄の下 | `PasswordField` |
| パスワードの変更（プロフィール） | 誤り | `validation.required`（current_password） | 今のパスワードを入れてください。 | 今のパスワードの欄の下 | `PasswordField` |
| 表示の名前の変更 | 成功 | `profile.name_updated` | 表示の名前を変えました。 | プロフィールの画面の上（約5秒で消える帯） | `StatusMessage`（`message`） |
| 表示の名前の変更 | 誤り | `validation.required`・`validation.string`・`validation.max.string`（name） | 表示の名前を入れてください。など | 表示の名前の欄の下 | `Field` |
| 共有ID の作り直し | 成功 | `profile.share_id_regenerated` | 共有IDを作り直しました。前の共有IDは、もう使えません。 | プロフィールの画面の上（約5秒で消える帯） | `StatusMessage`（`message`） |
| 共有ID の作り直し | 誤り | — | （確かめの規則が無い） | — | — |
| 招待コードを作る | 成功 | `admin.invitation_created` | 招待コードを作りました。 | 管理者の画面の上（約5秒で消える帯） | `StatusMessage`（`message`） |
| 招待コードを作る | 誤り | — | （確かめの規則が無い。重なりが続いたときの例外は画面に文を出さない。`docs/ledger.md` の「4-2」） | — | — |
| 仮のパスワードの発行 | 成功 | 直書き | 〇〇 さんの仮のパスワード／この値は二度と表示されません。…（`Admin.tsx`。値は flash の `temporaryPassword` で届く） | 管理者の画面の利用者の区画 | `Admin` のページ・`CopyableValue` |
| 仮のパスワードの発行 | 誤り | — | 404（居ない・ゲスト）・403（管理者）。文は無い（画面からは起きない） | — | — |
| ログアウト | 成功 | — | （文は無い） | — | — |
| コピー（回復コード・共有ID・招待コード・仮のパスワード） | 成功・誤り | 直書き | コピーしました。（見えない文）／コピーできませんでした。手で控えてください。 | コピーのボタンの横 | `CopyButton` |

## ボタンの名前と浮かぶ説明（直書き）

3-5c で足した文（どれもコードに直に書いた文）。読み上げの名前は `aria-label`、浮かぶ説明はマウスを乗せたとき・キーボードで移ったときに出る文。

| 部品 | 場面 | 読み上げの名前 | 浮かぶ説明 | ファイル |
| --- | --- | --- | --- | --- |
| 表示の切り替えのボタン（`ThemeToggle`） | 明るい表示のとき | 暗い表示にする | 暗い表示 | `resources/js/components/theme-toggle.tsx` |
| 表示の切り替えのボタン（`ThemeToggle`） | 暗い表示のとき | 明るい表示にする | 明るい表示 | `resources/js/components/theme-toggle.tsx` |
| アバターの器（メニューを開くボタン） | いつも（メニューが開いている間は浮かぶ説明を出さない） | アカウントのメニュー | アカウント | `resources/js/components/avatar-menu.tsx` |

- この節に載せたのは 3-5c で足した文だけで、前からあるアイコンだけのボタン（コピー・パスワードの目のボタン）の読み上げの名前と浮かぶ説明は載せていない

## 入力欄の案内の文

サーバーが規則の定数から文を作り、共有データ `inputHints` で全部の画面に渡す（`app/Http/Middleware/HandleInertiaRequests.php`）。画面は受け取った文を、ラベルの横に案内の色（`text-hint`）で出す。入力欄の `aria-describedby` が案内の文（id は `<欄のid>-hint`）を指す。

| 共有データの鍵 | `lang/ja/hints.php` の鍵 | 文（今の値） | 数の出どころ | 出る欄 |
| --- | --- | --- | --- | --- |
| `password` | `hints.password` | 8〜72文字。空白を除く半角の英数字と記号 | `App\Rules\PasswordPolicy` の `MIN_LENGTH`・`MAX_LENGTH` | 登録のパスワード、再設定の新しいパスワード、パスワードを変える部品の新しいパスワード（強制の画面とプロフィール） |
| `displayName` | `hints.display_name` | 50文字まで | `App\Rules\DisplayName` の `MAX_LENGTH` | 登録の表示の名前、プロフィールの表示の名前 |
| `loginId` | `hints.login_id` | 3〜30文字。半角の英小文字・数字・_・- | `App\Rules\LoginId` の `MIN_LENGTH`・`MAX_LENGTH` | 登録のログインID |
| `recoveryCode` | `hints.recovery_code` | ハイフンは入れても入れなくてもよい | （数は無い） | 再設定の回復コード |

- 案内の文の中の言葉の部分（「空白を除く半角の英数字と記号」「半角の英小文字・数字・_・-」）は、規則（`App\Rules\PasswordCharacters`・`LoginId::PATTERN`）を言葉にしたもので、定数からは作っていない。使える文字の規則を変えたら、`hints.php` の言葉も手で直す
- ログインの画面には案内を出さない（ログインには決まりを当てないため）。確認の欄（「パスワード（確認）」など）にも出さない

## 使われていない鍵・出る所が無いもの

| 鍵 | どうなっているか |
| --- | --- |
| `validation.regex` | 使う規則は login_id だけで、`validation.custom.login_id.regex` が上書きする。今は出ない |
| `validation.exists` | 使う規則は招待コードだけで、`validation.custom.invitation_code.exists` が上書きする。今は出ない |
| `validation.unique` | 使う規則は login_id だけで、`validation.custom.login_id.unique` が上書きする。今は出ない |
| `validation.boolean` | ログインの `remember` だけ。画面に出る所が無い（画面からは起きない） |
| `validation.attributes.remember` | `boolean` の文の中でだけ使う（上と同じく出ない） |
| `validation.confirmed` が付く欄 | `password` の欄に付く。登録・再設定・パスワードを変える部品の `errors.password_confirmation` には、どのサーバーの処理からも誤りが入らないので、確認の欄の下の誤りの文は出ない |

- 調べ方（3-5b3）：`lang/ja` の各鍵を `app`・`routes`・`resources` で探し、`validation` の規則の鍵は `app` の規則（`regex`・`unique`・`exists`・`boolean`・`max`・`min`）と突き合わせた。コマンド（`app/Console/Commands`）の文は画面に出ないので表に入れていない。`validation.php` に無い規則の文は英語（fallback）になるが、今使っている規則に無いことだけを見た
