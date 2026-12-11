<?php

use App\Http\Controllers\Admin\AdminController;
use App\Http\Controllers\Admin\InvitationCodeController;
use App\Http\Controllers\Admin\TemporaryPasswordController;
use App\Http\Controllers\Auth\LoginController;
use App\Http\Controllers\Auth\PasswordChangeController;
use App\Http\Controllers\Auth\PasswordResetController;
use App\Http\Controllers\Auth\RecoveryCodeController;
use App\Http\Controllers\Auth\RegisterController;
use App\Http\Controllers\DashboardController;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;
use Inertia\Response;

Route::get('/', fn (): Response => Inertia::render('Welcome'))->name('home');

Route::middleware('guest')->group(function () {
    Route::get('/register', [RegisterController::class, 'create'])->name('register');
    Route::post('/register', [RegisterController::class, 'store'])->middleware('throttle:6,1');

    Route::get('/login', [LoginController::class, 'create'])->name('login');
    Route::post('/login', [LoginController::class, 'store']);

    Route::get('/password/reset', [PasswordResetController::class, 'create'])->name('password.reset');
    Route::post('/password/reset', [PasswordResetController::class, 'store']);
});

// 登録の後（ログインしている）と再設定の後（ログインしていない）の両方から来る
Route::get('/recovery-code', [RecoveryCodeController::class, 'show'])->name('recovery-code');

Route::middleware('auth')->group(function () {
    Route::post('/logout', [LoginController::class, 'destroy'])->name('logout');

    Route::get('/dashboard', DashboardController::class)->name('dashboard');

    // パスワードを変える画面と処理。今は仮のパスワードの印が立っている人だけが使う（印の無い人はダッシュボードへ）。
    // 印が立っている間に通す入口の一覧は、App\Http\Middleware\RequirePasswordChange
    Route::get('/password/change', [PasswordChangeController::class, 'edit'])->name('password.change');
    Route::put('/password/change', [PasswordChangeController::class, 'update'])->name('password.change.update');
});

// 管理者だけが入れる入口。ログインしていない人はログインの画面へ（auth）、管理者でない人は 403（can:admin。判定は AppServiceProvider の Gate）
Route::middleware(['auth', 'can:admin'])->prefix('admin')->name('admin.')->group(function () {
    Route::get('/', [AdminController::class, 'index'])->name('index');
    Route::post('/invitation-codes', [InvitationCodeController::class, 'store'])->name('invitation-codes.store');
    Route::post('/users/{loginId}/temporary-password', [TemporaryPasswordController::class, 'store'])->name('users.temporary-password.store');
});
