<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\PasswordChangeRequest;
use App\Models\User;
use App\Support\RecoveryCode;
use App\Support\UserSessions;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/**
 * パスワードを変える画面と処理。
 * - 画面（edit）は、仮のパスワードの印が立っている人だけが使う（強制のとき。印の無い人はダッシュボードへ）
 * - 処理（update）は、強制のときと、プロフィールの画面からのふだんの変更の両方が使う。
 *   どちらかは PasswordChangeRequest が印で決め、今のパスワードを尋ねるかもそこで分ける。変えた後の流れは同じ
 * 回復コードは、パスワードの変更といつも連動して作り直す
 */
class PasswordChangeController extends Controller
{
    public function edit(Request $request): Response|RedirectResponse
    {
        if (! $this->mustChange($request)) {
            return redirect()->route('dashboard');
        }

        // 変える部品に、今のパスワードの欄を出すか。ここまで来るのは印が立っている人だけ（強制のとき）なので、いつも出さない。
        // 欄を出さなくても今のパスワードを飛ばせないのは、要求の側（PasswordChangeRequest）が印で決めるため
        return Inertia::render('PasswordChange', [
            'requiresCurrentPassword' => false,
        ]);
    }

    /**
     * 変え終えたら、回復コードで再設定したときと同じ流れにする：
     * 全部の端末のログインを切る → 回復コードの画面（ログインしていないので「ログインの画面へ」）→ ログインの画面に完了の知らせ
     *
     * @throws ValidationException
     */
    public function update(PasswordChangeRequest $request): RedirectResponse
    {
        $user = $request->user();

        if (! $user instanceof User) {
            return redirect()->route('login');
        }

        // そのままの値はこの変数の中にあるだけで、保存するのはハッシュだけ（トランザクションの中）
        $recoveryCode = RecoveryCode::generate();

        DB::transaction(function () use ($request, $user, $recoveryCode): void {
            $user->password = $request->string('password')->toString();
            $user->temporary_password_issued_at = null;
            $user->recovery_code_hash = RecoveryCode::hash($recoveryCode);
            // 全部の端末のログインを切る（remember_token の作り直しは、下の save() で保存する）
            UserSessions::endAll($user);
            $user->save();
        });

        // 今の端末もログアウトさせる（再設定の後と同じく、新しいパスワードでログインし直してもらう）
        Auth::guard('web')->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        // 作り直したセッションに入れる。回復コードの画面が、ログインの画面への知らせ（auth.reset_done）を入れる
        Inertia::flash('recoveryCode', RecoveryCode::format($recoveryCode));

        return redirect()->route('recovery-code');
    }

    private function mustChange(Request $request): bool
    {
        $user = $request->user();

        return $user instanceof User && $user->mustChangePassword();
    }
}
