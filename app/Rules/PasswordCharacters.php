<?php

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

/**
 * パスワードに使える文字を、空白を除く表示できる半角の文字（0x21〜0x7E。英数字と記号）だけにする。
 * 日本語・全角の文字・絵文字は、入力する環境によって同じに見えて違うバイトになりうる（正規化しないと入れなくなる）うえ、
 * bcrypt の72バイトでは文字数が足りなくなる。空白は、写したときの前後の空白や見えない空白で「合っているのに入れない」を生む。
 * Laravel の Password の部品は「〜を含むこと」を求めるものだけなので、自分で作る
 */
final class PasswordCharacters implements ValidationRule
{
    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        // 文字でない値は、Password の string の規則が断る
        if (is_string($value) && preg_match('/\A[\x21-\x7E]*\z/', $value) !== 1) {
            $fail('auth.password_characters')->translate();
        }
    }
}
