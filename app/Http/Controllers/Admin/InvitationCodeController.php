<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\InvitationCode;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;

/**
 * 管理者の画面から招待コードを作る。入口で auth と can:admin を通った人だけが来る。入力は受け取らない
 */
class InvitationCodeController extends Controller
{
    public function store(): RedirectResponse
    {
        InvitationCode::query()->create(['code' => InvitationCode::newUniqueCode()]);

        Inertia::flash('status', __('admin.invitation_created'));

        return redirect()->route('admin.index');
    }
}
