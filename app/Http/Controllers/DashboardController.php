<?php

namespace App\Http\Controllers;

use Inertia\Inertia;
use Inertia\Response;

/**
 * ログインの後の画面。管理者の画面の項目を出すかの値は、全部の画面に渡す共有データ（HandleInertiaRequests）が渡す
 */
class DashboardController extends Controller
{
    public function __invoke(): Response
    {
        return Inertia::render('Dashboard');
    }
}
