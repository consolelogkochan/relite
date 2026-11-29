<?php

namespace App\Support;

use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * 利用者の、全ての端末のログインを切る。パスワードを再設定するとき（PasswordResetController）と、
 * 締め出しを直すとき（admin:reset）の両方から使う
 */
final class UserSessions
{
    /**
     * 「ログインしたまま」のクッキーを使えなくするために remember_token を作り直し、
     * セッションをデータベースに置いているときは、その利用者の行を消す。
     * 保存はしない。呼ぶ側が、同じトランザクションの中で、ほかの変更と一緒に $user->save() で保存する
     */
    public static function endAll(User $user): void
    {
        $user->setRememberToken(Str::random(60));

        if (config('session.driver') === 'database') {
            DB::table(config()->string('session.table', 'sessions'))
                ->where('user_id', $user->getKey())
                ->delete();
        }
    }
}
