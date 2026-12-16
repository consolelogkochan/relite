<?php

namespace Tests\Feature;

use App\Models\User;
use App\Support\FailureLimiter;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\ViewErrorBag;
use Illuminate\Testing\TestResponse;
use PHPUnit\Framework\Attributes\DataProvider;
use Symfony\Component\HttpFoundation\Response;
use Tests\TestCase;

/**
 * 失敗の数えの戻る時間（15分）と、誤りの文の待ち時間（分。切り上げ）。
 * ログイン・再設定・ふだんのパスワードの変更の3つ（3-4a の確かめることの一覧の 26）
 */
class FailureWaitTest extends TestCase
{
    use RefreshDatabase;

    private const PASSWORD = 'old-password';

    private const CODE = 'abcd1234efgh5678';

    /**
     * 道ごとの、誤りを付ける欄と、待ちの文の頭
     *
     * @return array<string, array{string, string, string}>
     */
    public static function routes(): array
    {
        return [
            'ログイン' => ['login', 'login_id', 'ログインの失敗が続きました。'],
            '再設定' => ['reset', 'login_id', '再設定の失敗が続きました。'],
            'ふだんの変更' => ['change', 'current_password', '今のパスワードの間違いが続きました。'],
        ];
    }

    private function makeUser(): User
    {
        return User::factory()->withRecoveryCode(self::CODE)->create(['login_id' => 'taro', 'password' => self::PASSWORD]);
    }

    /**
     * その道で1回送る。$right が true なら合っている値、false なら間違った値
     *
     * @return TestResponse<Response>
     */
    private function attempt(string $route, User $user, bool $right): TestResponse
    {
        return match ($route) {
            'login' => $this->post('/login', ['login_id' => 'taro', 'password' => $right ? self::PASSWORD : 'wrong-password']),
            'reset' => $this->post('/password/reset', [
                'login_id' => 'taro',
                'recovery_code' => $right ? self::CODE : 'wrongcode0000000',
                'password' => 'new-password',
                'password_confirmation' => 'new-password',
            ]),
            default => $this->actingAs($user)->put('/password/change', [
                'current_password' => $right ? self::PASSWORD : 'wrong-password',
                'password' => 'new-password',
                'password_confirmation' => 'new-password',
            ]),
        };
    }

    /**
     * 直前の応答の、その欄の最初の誤りの文が $expected であること
     */
    private function assertWait(string $field, string $expected): void
    {
        $errors = session('errors');
        $this->assertInstanceOf(ViewErrorBag::class, $errors);
        $this->assertSame($expected, $errors->first($field));
    }

    private function failFiveTimes(string $route, User $user): void
    {
        for ($i = 0; $i < FailureLimiter::PER_LOGIN_ID; $i++) {
            $this->attempt($route, $user, false);
        }
    }

    public function test_the_count_returns_after_fifteen_minutes(): void
    {
        $this->assertSame(900, FailureLimiter::DECAY_SECONDS);
    }

    #[DataProvider('routes')]
    public function test_the_wait_is_shown_in_minutes_and_ends_after_fifteen_minutes(string $route, string $field, string $prefix): void
    {
        $user = $this->makeUser();
        $this->freezeSecond();
        $this->failFiveTimes($route, $user);

        // 上限の直後：15分
        $this->attempt($route, $user, true)->assertSessionHasErrors($field);
        $this->assertWait($field, $prefix.'15分後にもう一度お試しください。');

        // 残り14分1秒：切り上げて15分
        $this->travel(59)->seconds();
        $this->attempt($route, $user, true)->assertSessionHasErrors($field);
        $this->assertWait($field, $prefix.'15分後にもう一度お試しください。');

        // 残り30秒：1分未満でも1分
        $this->travel(14 * 60 + 30 - 59)->seconds();
        $this->attempt($route, $user, true)->assertSessionHasErrors($field);
        $this->assertWait($field, $prefix.'1分後にもう一度お試しください。');

        // 最初の失敗から15分：戻る（合っている値で通る）
        $this->travel(30)->seconds();
        $this->attempt($route, $user, true)->assertSessionHasNoErrors()->assertRedirect();
    }

    /**
     * 戻る時間は、最初の失敗から数える（失敗のたびには延びない）
     */
    #[DataProvider('routes')]
    public function test_the_wait_counts_from_the_first_failure(string $route, string $field, string $prefix): void
    {
        $user = $this->makeUser();
        $this->freezeSecond();

        $this->attempt($route, $user, false);
        $this->travel(10)->minutes();
        for ($i = 1; $i < FailureLimiter::PER_LOGIN_ID; $i++) {
            $this->attempt($route, $user, false);
        }

        $this->attempt($route, $user, true)->assertSessionHasErrors($field);
        $this->assertWait($field, $prefix.'5分後にもう一度お試しください。');
    }

    public function test_minutes_are_rounded_up(): void
    {
        $this->assertSame(1, FailureLimiter::minutesToWait(0));
        $this->assertSame(1, FailureLimiter::minutesToWait(1));
        $this->assertSame(1, FailureLimiter::minutesToWait(60));
        $this->assertSame(2, FailureLimiter::minutesToWait(61));
        $this->assertSame(15, FailureLimiter::minutesToWait(900));
    }
}
