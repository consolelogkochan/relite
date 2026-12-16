<?php

namespace App\Providers;

use App\Models\User;
use App\Rules\PasswordPolicy;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\ServiceProvider;
use Illuminate\Validation\Rules\Password;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        // 管理者かどうかの判定はここだけに置く。入口（routes/web.php の can:admin）も、
        // ログインの後の画面にリンクを出すか（DashboardController）も、この判定を使う
        // is_admin は、作ったばかりのモデルでも既定の値 false が入る（App\Models\User の $attributes）。
        // 比べ方は、念のため true のときだけ通す形にしている
        Gate::define('admin', fn (User $user): bool => $user->is_admin === true);

        // パスワードの規則は、登録・再設定・変更の3か所がどれも Password::defaults() で使う。
        // 8文字以上・72文字まで・使える文字は半角の英数字と記号だけ（数と理由は App\Rules\PasswordPolicy）
        Password::defaults(fn (): Password => PasswordPolicy::rule());
    }
}
