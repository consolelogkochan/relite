<?php

namespace App\Http\Middleware;

use App\Models\User;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * 変更の強制の関所。ログインしていて、仮のパスワードの印が立っている人の要求は、
 * 許す入口（ALLOWED_ROUTES）のほかは全部、パスワードを変える画面へ送る。
 * web の全部の要求の前に挟む（bootstrap/app.php）。入口を後から足しても、足し忘れが止まる側に倒れるため
 */
class RequirePasswordChange
{
    /**
     * 印が立っている間も通す入口（名前で書く）。許す一覧はここだけに置く
     *
     * @var list<string>
     */
    public const ALLOWED_ROUTES = [
        'password.change',
        'password.change.update',
        'logout',
    ];

    /**
     * @param  Closure(Request): Response  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if ($user instanceof User && $user->mustChangePassword() && ! $request->routeIs(...self::ALLOWED_ROUTES)) {
            // Inertia の要求でも、HandleInertiaRequests が PUT などの後の 302 を 303 に直すので、そのまま移る
            return redirect()->route('password.change');
        }

        return $next($request);
    }
}
