<?php

namespace App\Http\Requests\Profile;

use App\Models\User;
use App\Rules\DisplayName;
use Illuminate\Foundation\Http\FormRequest;

/**
 * 表示の名前を変える要求。規則は登録と同じ（App\Rules\DisplayName）。今のパスワードは尋ねない
 * （名前を変えられても、本人はログインできるため。パスワードを変えるときだけ確かめ直す）
 */
class ProfileNameRequest extends FormRequest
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
        return [
            'name' => DisplayName::rules(),
        ];
    }
}
