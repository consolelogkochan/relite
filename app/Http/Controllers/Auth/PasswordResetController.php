<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\PasswordResetRequest;
use App\Support\FailureLimiter;
use App\Support\RecoveryCode;
use App\Support\UserSessions;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/**
 * 回復コードでパスワードを再設定する（メールは使わない）
 */
class PasswordResetController extends Controller
{
    public function create(): Response
    {
        return Inertia::render('PasswordReset');
    }

    /**
     * 合えば、パスワードを書き換え、ほかの端末のログインを切り、新しい回復コードを作る。
     * 古い回復コードは、ハッシュを置き換えるので使えなくなる。自動ではログインさせない。
     * 済んだら、同じ IP のログインの数え（「ログインID｜IP」）を消す
     *
     * @throws ValidationException
     */
    public function store(PasswordResetRequest $request): RedirectResponse
    {
        $user = $request->authenticatedUser();
        // そのままの値はこの変数の中にあるだけで、保存するのはハッシュだけ（トランザクションの中）。
        // トランザクションが失敗すれば flash まで進まないので、どこにも残らない
        $recoveryCode = RecoveryCode::generate();

        DB::transaction(function () use ($request, $user, $recoveryCode): void {
            $user->password = $request->string('password')->toString();
            $user->recovery_code_hash = RecoveryCode::hash($recoveryCode);
            // ほかの端末のログインを切る（App\Support\UserSessions。remember_token の作り直しは、下の save() で保存する）
            UserSessions::endAll($user);
            $user->save();
        });

        // ログインで間違えて止められていても、新しいパスワードですぐ入れるようにする。回復コードが合ったことで
        // 本人と確かめられたので、ログインの数えを残しても守りにならない。再設定したのと同じ所から入るので、
        // 同じ IP の数えを消せば足りる。消すのは「ログインID｜IP」だけで、「IP だけ」は残す（FailureLimiter::clear()）。
        // 名前とキーはログインの数え（App\Http\Requests\Auth\LoginRequest::limiter()）と同じ形にする。
        // ここまで来るのは、規則の確かめ・回復コードの照合・トランザクションが全部通ったときだけ（失敗なら消さない）。
        // 管理者の仮のパスワードの発行では、本人の IP が分からないので消さない
        (new FailureLimiter('login', $user->login_id, (string) $request->ip()))->clear();

        Inertia::flash('recoveryCode', RecoveryCode::format($recoveryCode));

        return redirect()->route('recovery-code');
    }
}
