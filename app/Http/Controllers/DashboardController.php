<?php

namespace App\Http\Controllers;

use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

/**
 * ログインの後の画面
 */
class DashboardController extends Controller
{
    /**
     * 管理者の画面へのリンクを出すかは、入口と同じ Gate の判定で決める。
     * 管理者でない人には、この値そのものを渡さない（すべての画面に渡す share() にはしない）
     */
    public function __invoke(): Response
    {
        return Inertia::render('Dashboard', Gate::allows('admin') ? ['canOpenAdmin' => true] : []);
    }
}
