<?php

namespace App\Support;

use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\ValidationException;

/**
 * ログイン・再設定・ふだんのパスワードの変更（今のパスワード）の失敗を数える。失敗だけを数え、2つを重ねる。
 * - 「ログインID｜IP」の組で PER_LOGIN_ID 回まで（1つのログインID を狙う総当たりを止める）
 * - 「IP だけ」で PER_IP 回まで（1つの IP からログインID を変えながら試す攻撃を止める）
 * どちらも DECAY_SECONDS で戻る（最初の失敗から数える。失敗のたびには延びない）。成功したら「ログインID｜IP」だけを消す
 * （「IP だけ」を成功で消すと、自分のアカウントでの成功を挟んで数えを戻せるため）。
 * 回復コードでの再設定が済んだときも、ログインの数えの「ログインID｜IP」を消す（PasswordResetController::store()）
 */
final class FailureLimiter
{
    public const PER_LOGIN_ID = 5;

    public const PER_IP = 20;

    /**
     * 数えが戻るまでの時間（15分）。60秒では、1つの IP から1つのアカウントへ1日に約7,200回試せる（15分なら約480回）。
     * 数えは「ログインID｜IP」と「IP だけ」に分けているので、ほかの IP の人が本人を締め出すことはできない。
     * ただし、同じ IP の後ろにいる人（同じ家や会社の回線）なら、次の2つで本人も待つ：
     * ① 同じ IP から、合わせて PER_IP 回間違えたとき（「IP だけ」の数え。その IP の全員が待つ）
     * ② 同じ IP から、本人のログインID で PER_LOGIN_ID 回間違えたとき（「ログインID｜IP」の数えを共有する）。
     * 15分の値は、よく使われる幅（数分〜30分）から、数人の規模と回復コードの道を踏まえて選んだ（決まった公の値は無い）
     */
    public const DECAY_SECONDS = 900;

    /**
     * @param  string  $name  数えを分ける名前（login・password-reset・password-change）
     */
    public function __construct(
        private readonly string $name,
        private readonly string $loginId,
        private readonly string $ip,
    ) {}

    /**
     * どちらかの上限を超えていれば、待つ時間（分。切り上げ）を入れた誤りを投げる
     *
     * @param  string  $field  誤りを付ける欄
     * @param  string  $messageKey  誤りの文の翻訳のキー（:minutes を持つ）
     *
     * @throws ValidationException
     */
    public function ensureNotLimited(string $field, string $messageKey): void
    {
        $seconds = 0;

        foreach ($this->limits() as $key => $max) {
            if (RateLimiter::tooManyAttempts($key, $max)) {
                $seconds = max($seconds, RateLimiter::availableIn($key));
            }
        }

        if ($seconds > 0) {
            throw ValidationException::withMessages([
                $field => __($messageKey, ['minutes' => self::minutesToWait($seconds)]),
            ]);
        }
    }

    /**
     * 待つ秒数を、誤りの文に出す分にする（切り上げ。1分未満でも1分）
     */
    public static function minutesToWait(int $seconds): int
    {
        return max(1, intdiv($seconds + 59, 60));
    }

    /**
     * 失敗を1回数える（両方のキー）
     */
    public function hit(): void
    {
        foreach (array_keys($this->limits()) as $key) {
            RateLimiter::hit($key, self::DECAY_SECONDS);
        }
    }

    /**
     * 成功したとき、「ログインID｜IP」の数えだけを消す
     */
    public function clear(): void
    {
        RateLimiter::clear($this->loginIdKey());
    }

    /**
     * @return array<string, int>
     */
    private function limits(): array
    {
        return [
            $this->loginIdKey() => self::PER_LOGIN_ID,
            $this->name.':ip:'.$this->ip => self::PER_IP,
        ];
    }

    private function loginIdKey(): string
    {
        return $this->name.':login_id:'.$this->loginId.'|'.$this->ip;
    }
}
