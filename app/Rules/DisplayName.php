<?php

namespace App\Rules;

/**
 * 表示の名前の規則。登録（RegisterRequest）とプロフィールでの変更（ProfileNameRequest）の両方が、ここから使う
 * （前後の空白は、確かめる前に TrimStrings が取る）
 */
final class DisplayName
{
    /** 表示の名前の最大の長さ（文字） */
    public const MAX_LENGTH = 50;

    /**
     * @return list<string>
     */
    public static function rules(): array
    {
        return ['required', 'string', 'max:'.self::MAX_LENGTH];
    }
}
