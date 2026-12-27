<?php

namespace App\Rules;

/**
 * ログインID の規則。登録（RegisterRequest）が、ここから使う。画面の案内の文（HandleInertiaRequests の inputHints）も、
 * 同じ定数から数を入れる（決まりと案内が食い違わないように）。
 * ログインと再設定では当てない（入れられた値で探すだけ）。確かめる前の小文字へのそろえは、RegisterRequest が行う
 */
final class LoginId
{
    /** ログインID の最短の長さ（文字） */
    public const MIN_LENGTH = 3;

    /** ログインID の最大の長さ（文字） */
    public const MAX_LENGTH = 30;

    /** 使える文字（半角の英小文字・数字・_・-） */
    public const PATTERN = '/\A[a-z0-9_-]+\z/';

    /**
     * 重ならないことの確かめ（unique）は含めない。使う所が足す
     *
     * @return list<string>
     */
    public static function rules(): array
    {
        return ['required', 'string', 'min:'.self::MIN_LENGTH, 'max:'.self::MAX_LENGTH, 'regex:'.self::PATTERN];
    }
}
