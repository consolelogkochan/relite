<?php

namespace App\Http\Requests\Auth;

use App\Models\User;
use App\Support\FailureLimiter;
use Closure;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\Validator;

/**
 * パスワードを変える要求。強制のときとふだんのときの2つがあり、どちらかはサーバーが利用者の印で決める
 * （画面から送られた値では決めない。画面に「強制です」と名乗らせると、今のパスワードを飛ばせるため）。
 * - 強制（仮のパスワードの印が立っている）：新しいパスワード2回。今のパスワードは尋ねない
 *   （直前に仮のパスワードでログインしていて、関所がほかの画面を閉じているため）。仮のパスワードと同じなら断る
 * - ふだん（印が無い）：今のパスワード・新しいパスワード2回。今のパスワードを照らし、間違いの数を数える
 *   （盗んだセッションから、今のパスワードを総当たりで当てさせないため）。今のパスワードと同じなら断る
 */
class PasswordChangeRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() instanceof User;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $forced = $this->isForced();

        $rules = [
            'password' => [
                'required',
                'confirmed',
                Password::defaults(),
                $forced ? $this->notSameAsTemporary() : $this->notSameAsCurrentInput(),
            ],
        ];

        if (! $forced) {
            $rules['current_password'] = ['required', 'string'];
        }

        return $rules;
    }

    /**
     * ふだんのときだけ、規則の確かめの後に今のパスワードを照らす。
     * 上限を超えていれば、照らす前に断る（ほかの欄の誤りは返さない）
     *
     * @return list<Closure(Validator): void>
     */
    public function after(): array
    {
        if ($this->isForced()) {
            return [];
        }

        return [
            function (Validator $validator): void {
                $current = $this->input('current_password');

                // 空のときは required の誤りが出ている。数えない
                if (! is_string($current) || $current === '') {
                    return;
                }

                $limiter = $this->limiter();
                $limiter->ensureNotLimited('current_password', 'auth.password_change_throttle');

                $user = $this->user();

                if ($user instanceof User && Hash::check($current, $user->password)) {
                    $limiter->clear();

                    return;
                }

                $limiter->hit();
                $validator->errors()->add('current_password', __('auth.current_password_wrong'));
            },
        ];
    }

    /**
     * 強制のときか。サーバーの側の印（temporary_password_issued_at）だけで決める
     */
    public function isForced(): bool
    {
        $user = $this->user();

        return $user instanceof User && $user->mustChangePassword();
    }

    /**
     * 強制のとき：今のパスワード（仮のパスワード）と同じなら断る。管理者も知っている値のままにしないため
     */
    private function notSameAsTemporary(): Closure
    {
        return function (string $attribute, mixed $value, Closure $fail): void {
            $user = $this->user();

            if ($user instanceof User && is_string($value) && Hash::check($value, $user->password)) {
                $fail(__('auth.password_same_as_temporary'));
            }
        };
    }

    /**
     * ふだんのとき：今のパスワードの欄に入れた値と同じなら断る。
     * 保存しているハッシュとは比べない。比べると、今のパスワードが違っていても「同じです」の誤りで
     * 今のパスワードを当てられ、間違いの数え（FailureLimiter）を通らない抜け道になるため。
     * 今のパスワードが合っていれば、入れた値と比べることは、今のパスワードと比べることと同じになる
     */
    private function notSameAsCurrentInput(): Closure
    {
        return function (string $attribute, mixed $value, Closure $fail): void {
            $current = $this->input('current_password');

            if (is_string($value) && is_string($current) && $current !== '' && hash_equals($current, $value)) {
                $fail(__('auth.password_same_as_current'));
            }
        };
    }

    /**
     * 今のパスワードの間違いの数え（ログイン・再設定と同じ仕組み。数えは分ける。ログインID は本人のもの）
     */
    private function limiter(): FailureLimiter
    {
        $user = $this->user();
        $loginId = $user instanceof User ? $user->login_id : '';

        return new FailureLimiter('password-change', $loginId, (string) $this->ip());
    }
}
