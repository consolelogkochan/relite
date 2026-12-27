<?php

namespace App\Http\Middleware;

use App\Rules\DisplayName;
use App\Rules\LoginId;
use App\Rules\PasswordPolicy;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        return [
            ...parent::share($request),
            // 画面に渡す利用者の情報は、表示の名前だけにする（ログインID・パスワードのハッシュなどは渡さない）
            'auth' => [
                'user' => fn () => $request->user() === null ? null : [
                    'name' => $request->user()->name,
                ],
            ],
            // 管理者の画面の項目（ログインの後の外枠のメニュー）を出すか。入口と同じ Gate の判定で決め、
            // 管理者にだけキーを足す（管理者でない人とログインしていない人には、キーそのものを渡さない）
            ...($request->user()?->can('admin') === true ? ['canOpenAdmin' => true] : []),
            // 入力欄の下に出す案内の文（lang/ja/hints.php）。数は、サーバーが確かめに使う規則の定数から入れる。
            // 画面には決まりの数を書かず、ここから受け取るだけにする（決まりを変えても、案内が食い違わない）
            'inputHints' => fn () => self::inputHints(),
        ];
    }

    /**
     * @return array{password: string, displayName: string, loginId: string, recoveryCode: string}
     */
    private static function inputHints(): array
    {
        return [
            'password' => __('hints.password', ['min' => PasswordPolicy::MIN_LENGTH, 'max' => PasswordPolicy::MAX_LENGTH]),
            'displayName' => __('hints.display_name', ['max' => DisplayName::MAX_LENGTH]),
            'loginId' => __('hints.login_id', ['min' => LoginId::MIN_LENGTH, 'max' => LoginId::MAX_LENGTH]),
            'recoveryCode' => __('hints.recovery_code'),
        ];
    }
}
