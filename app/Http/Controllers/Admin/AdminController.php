<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\InvitationCode;
use App\Models\User;
use Inertia\Inertia;
use Inertia\Response;

/**
 * 管理者の画面（招待コードと利用者の一覧を1つの画面にする）。入口で auth と can:admin を通った人だけが来る
 */
class AdminController extends Controller
{
    /**
     * 画面に渡す値は、項目を1つずつ書き出して作る（モデルをそのまま渡さない。
     * パスワードと回復コードのハッシュを画面に渡さないため。回復コードは有・無だけ）
     */
    public function index(): Response
    {
        $invitationCodes = InvitationCode::query()
            ->whereNull('used_at')
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->get()
            ->map(fn (InvitationCode $code): array => [
                'code' => $code->code,
                'createdAt' => $code->created_at?->toDateString(),
            ])
            ->all();

        $users = User::query()
            ->whereNull('guest_expires_at')
            ->with('invitationCode')
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->get()
            ->map(fn (User $user): array => [
                'loginId' => $user->login_id,
                'name' => $user->name,
                'isAdmin' => $user->is_admin,
                'hasRecoveryCode' => $user->recovery_code_hash !== null,
                'invitationCode' => $user->invitationCode?->code,
                'createdAt' => $user->created_at?->toDateString(),
                // 仮のパスワードを発行し、本人がまだ変えていないときだけ、発行の日時（変更待ち）。
                // アプリの時間帯は UTC なので、時刻つきの形（ISO 8601）で渡し、画面がブラウザの時間帯で見せる
                'temporaryPasswordIssuedAt' => $user->temporary_password_issued_at?->toIso8601String(),
            ])
            ->all();

        return Inertia::render('Admin', [
            'invitationCodes' => $invitationCodes,
            'users' => $users,
        ]);
    }
}
