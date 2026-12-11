<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Support\RandomCode;
use App\Support\UserSessions;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;

/**
 * 管理者の画面から、回復コードも失くした利用者に仮のパスワードを発行する。入口で auth と can:admin を通った人だけが来る。
 * 何度でも発行できる（パスワードの列を上書きするので、使える仮のパスワードはいつも最後の1つだけ）
 */
class TemporaryPasswordController extends Controller
{
    /** 仮のパスワードの長さ（文字は RandomCode の小文字の英字と数字） */
    public const LENGTH = 16;

    /**
     * 相手はログインID で指す。入口で暗黙の結び付け（{user:login_id}）を使わないのは、
     * 結び付けが can:admin より先に動き、管理者でない人にも「居る・居ない」が 404 と 403 の違いで分かるため
     */
    public function store(string $loginId): RedirectResponse
    {
        $user = User::query()->where('login_id', $loginId)->first();

        // 居ない・ゲストは 404（ゲストは一覧に出ない利用者で、発行の相手にしない）
        abort_if($user === null || $user->isGuest(), 404);
        // 管理者には出さない（画面から管理者に出せると、管理者の席を取れる。管理者の締め出しは SSH の admin:reset）
        abort_if($user->is_admin, 403);

        // そのままの値はこの変数の中にあるだけで、保存するのはハッシュだけ（トランザクションの中）。
        // トランザクションが失敗すれば flash まで進まないので、どこにも残らない
        $temporaryPassword = RandomCode::make(self::LENGTH);

        DB::transaction(function () use ($user, $temporaryPassword): void {
            // password の列は型の変換（hashed）で、保存するときにハッシュになる
            $user->password = $temporaryPassword;
            $user->temporary_password_issued_at = now();
            // 回復コードを使えなくする（乗っ取った人が回復コードで取り返すのを防ぐ。変え終えたら作り直す）
            $user->recovery_code_hash = null;
            // 全部の端末のログインを切る（乗っ取った人の開いている端末を追い出す。remember_token は下の save() で保存する）
            UserSessions::endAll($user);
            $user->save();
        });

        // 値は管理者の画面に1回だけ渡す（次の1回の応答で消える。ログには書かない）
        Inertia::flash('temporaryPassword', [
            'loginId' => $user->login_id,
            'value' => $temporaryPassword,
        ]);

        return redirect()->route('admin.index');
    }
}
