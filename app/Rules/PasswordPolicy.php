<?php

namespace App\Rules;

use Illuminate\Validation\Rules\Password;

/**
 * パスワードの決まり。登録・再設定・変更の3か所が Password::defaults() で使う（AppServiceProvider で defaults にする）。
 * ログインには当てない（今ある利用者は、この決まりの外のパスワードのままでもログインできる）
 */
final class PasswordPolicy
{
    /** 最短の長さ（文字） */
    public const MIN_LENGTH = 8;

    /**
     * 最長の長さ（文字）。bcrypt は、パスワードの先頭72バイトより後ろを使わない（後ろだけが違う値でも通る）。
     * 使える文字を半角（1文字1バイト。App\Rules\PasswordCharacters）に限っているので、72文字＝72バイトになる
     */
    public const MAX_LENGTH = 72;

    public static function rule(): Password
    {
        return Password::min(self::MIN_LENGTH)
            ->max(self::MAX_LENGTH)
            ->rules([new PasswordCharacters]);
    }
}
