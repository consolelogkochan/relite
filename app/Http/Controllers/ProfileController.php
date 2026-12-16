<?php

namespace App\Http\Controllers;

use App\Http\Requests\Profile\ProfileNameRequest;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * プロフィールの画面と、表示の名前の変更・共有ID の作り直し。
 * パスワードの変更は、強制のときと同じ処理（Auth\PasswordChangeController）に送る。
 * 今のパスワードで確かめ直すのは、パスワードの変更だけ（名前と共有ID は、変えられても本人がログインできるため）
 */
class ProfileController extends Controller
{
    /**
     * ログインID と共有ID は、この画面にだけ渡す（すべての画面に渡す share() には入れない）
     */
    public function show(Request $request): Response
    {
        $user = $this->user($request);

        return Inertia::render('Profile', [
            'loginId' => $user->login_id,
            'shareId' => $user->share_id,
            // パスワードを変える部品に、今のパスワードの欄を出すか。印の無い人だけがここに来るので true になる
            'requiresCurrentPassword' => ! $user->mustChangePassword(),
        ]);
    }

    public function updateName(ProfileNameRequest $request): RedirectResponse
    {
        $user = $this->user($request);
        $user->name = $request->string('name')->toString();
        $user->save();

        Inertia::flash('status', __('profile.name_updated'));

        return redirect()->route('profile');
    }

    /**
     * 共有ID を作り直す（保存も User::regenerateShareId() の中で行う）。前の値は使えなくなる
     */
    public function regenerateShareId(Request $request): RedirectResponse
    {
        $this->user($request)->regenerateShareId();

        Inertia::flash('status', __('profile.share_id_regenerated'));

        return redirect()->route('profile');
    }

    /**
     * 入口は auth の組にあるので、ここに来るのはログインしている人だけ
     */
    private function user(Request $request): User
    {
        $user = $request->user();
        abort_unless($user instanceof User, 401);

        return $user;
    }
}
