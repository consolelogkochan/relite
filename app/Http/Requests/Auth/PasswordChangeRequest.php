<?php

namespace App\Http\Requests\Auth;

use App\Models\User;
use Closure;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rules\Password;

/**
 * パスワードを変える要求（新しいパスワード2回）。今は、仮のパスワードの印が立っている人だけが送れる。
 * 印の無い人の要求は、入力を確かめる前にダッシュボードへ送る（誤りの文を返さない）
 */
class PasswordChangeRequest extends FormRequest
{
    public function authorize(): bool
    {
        $user = $this->user();

        return $user instanceof User && $user->mustChangePassword();
    }

    /**
     * 印の無い人は 403 ではなく、ダッシュボードへ送る（変える画面を開いたときと同じ扱い）
     */
    protected function failedAuthorization(): void
    {
        throw new HttpResponseException(redirect()->route('dashboard'));
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'password' => [
                'required',
                'confirmed',
                Password::defaults(),
                // 今のパスワード（仮のパスワード）と同じなら断る。管理者も知っている値のままにしないため
                function (string $attribute, mixed $value, Closure $fail): void {
                    $user = $this->user();

                    if ($user instanceof User && is_string($value) && Hash::check($value, $user->password)) {
                        $fail(__('auth.password_same_as_temporary'));
                    }
                },
            ],
        ];
    }
}
