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
 * パスワードを変える画面と処理。今は、仮のパスワードの印が立っている人だけが使う
 * （ふだんの変更の入口は、プロフィールの画面を作るときに開く）。
 * 印が立っている間は、今のパスワードを尋ねない（直前に仮のパスワードでログインしていて、関所がほかの画面を閉じているため）。
 * 回復コードは、パスワードの変更といつも連動して作り直す
 */
class PasswordChangeController extends Controller
{
    public function edit(Request $request): Response|RedirectResponse
    {
        if (! $this->mustChange($request)) {
            return redirect()->route('dashboard');
        }

        return Inertia::render('PasswordChange');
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

        if (! $user instanceof User || ! $user->mustChangePassword()) {
            return redirect()->route('dashboard');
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
