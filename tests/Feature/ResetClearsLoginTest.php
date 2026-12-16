<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\ViewErrorBag;
use RuntimeException;
use Tests\TestCase;

/**
 * 回復コードで再設定できたら、同じ IP のログインの数え（「ログインID｜IP」）を消す。
 * 「IP だけ」の数えは残し、再設定が失敗したときは何も消さない
 */
class ResetClearsLoginTest extends TestCase
{
    use RefreshDatabase;

    /** テストのための回復コード（区切りの無い形） */
    private const CODE = 'abcd1234efgh5678';

    private const OTHER_IP = '192.0.2.10';

    private function makeUser(): User
    {
        return User::factory()
            ->withRecoveryCode(self::CODE)
            ->create(['login_id' => 'taro', 'password' => 'old-password']);
    }

    /**
     * @param  array<string, string>  $override
     * @return array<string, string>
     */
    private function resetInput(array $override = []): array
    {
        return [
            'login_id' => 'taro',
            'recovery_code' => self::CODE,
            'password' => 'new-password',
            'password_confirmation' => 'new-password',
            ...$override,
        ];
    }

    private function failLogins(int $times, string $loginId = 'taro'): void
    {
        for ($i = 0; $i < $times; $i++) {
            $this->post('/login', ['login_id' => $loginId, 'password' => 'wrong-password']);
        }
    }

    private function assertLoginRefusedAsThrottled(string $password): void
    {
        $this->post('/login', ['login_id' => 'taro', 'password' => $password])->assertSessionHasErrors('login_id');
        $errors = session('errors');
        $this->assertInstanceOf(ViewErrorBag::class, $errors);
        $this->assertMatchesRegularExpression('/\Aログインの失敗が続きました。/u', (string) $errors->first('login_id'));
        $this->assertGuest();
    }

    public function test_a_user_locked_out_of_login_can_log_in_right_after_resetting_from_the_same_ip(): void
    {
        $user = $this->makeUser();
        $this->failLogins(5);
        $this->assertLoginRefusedAsThrottled('old-password');

        $this->post('/password/reset', $this->resetInput())->assertRedirect('/recovery-code');

        $this->post('/login', ['login_id' => 'taro', 'password' => 'new-password'])->assertRedirect('/dashboard');
        $this->assertAuthenticatedAs($user);
    }

    public function test_a_login_id_typed_in_capitals_at_login_is_also_cleared(): void
    {
        $user = $this->makeUser();
        // ログインは入力を小文字にそろえてから数えるので、大文字で間違えても同じ数えに入る
        $this->failLogins(5, 'TARO');
        $this->assertLoginRefusedAsThrottled('old-password');

        $this->post('/password/reset', $this->resetInput(['login_id' => 'Taro']))->assertRedirect('/recovery-code');

        $this->post('/login', ['login_id' => 'taro', 'password' => 'new-password'])->assertRedirect('/dashboard');
        $this->assertAuthenticatedAs($user);
    }

    public function test_resetting_from_another_ip_does_not_clear_the_login_count(): void
    {
        $this->makeUser();
        $this->failLogins(5);

        $this->withServerVariables(['REMOTE_ADDR' => self::OTHER_IP])
            ->post('/password/reset', $this->resetInput())
            ->assertRedirect('/recovery-code');

        $this->withServerVariables(['REMOTE_ADDR' => '127.0.0.1']);
        $this->assertLoginRefusedAsThrottled('new-password');
    }

    public function test_resetting_keeps_the_ip_only_login_count(): void
    {
        $this->makeUser();
        // 「ログインID｜IP」に5回、「IP だけ」に合わせて20回
        $this->failLogins(5);
        for ($i = 0; $i < 15; $i++) {
            $this->post('/login', ['login_id' => 'nobody'.$i, 'password' => 'wrong-password']);
        }

        $this->post('/password/reset', $this->resetInput())->assertRedirect('/recovery-code');

        $this->assertLoginRefusedAsThrottled('new-password');
    }

    public function test_a_wrong_recovery_code_does_not_clear_the_login_count(): void
    {
        $user = $this->makeUser();
        $this->failLogins(5);

        $this->post('/password/reset', $this->resetInput(['recovery_code' => 'zzzz-zzzz-zzzz-zzzz']))
            ->assertSessionHasErrors(['login_id' => 'ログインIDか回復コードが違います。']);

        $this->assertLoginRefusedAsThrottled('old-password');
        $this->assertTrue(Hash::check('old-password', (string) $user->fresh()?->password));
    }

    public function test_a_password_against_the_rule_does_not_clear_the_login_count(): void
    {
        $user = $this->makeUser();
        $this->failLogins(5);

        $this->post('/password/reset', $this->resetInput(['password' => 'short', 'password_confirmation' => 'short']))
            ->assertSessionHasErrors('password');

        $this->assertLoginRefusedAsThrottled('old-password');
        $this->assertTrue(Hash::check('old-password', (string) $user->fresh()?->password));
    }

    public function test_a_failed_transaction_does_not_clear_the_login_count(): void
    {
        $user = $this->makeUser();
        $this->failLogins(5);

        // 保存で失敗させ、トランザクションを戻させる（User に saving の聞き手は無いので、後で丸ごと外せる）
        User::saving(function (): void {
            throw new RuntimeException('saving failed');
        });

        $this->withoutExceptionHandling();
        try {
            $this->post('/password/reset', $this->resetInput());
            $this->fail('the reset should have thrown');
        } catch (RuntimeException $e) {
            $this->assertSame('saving failed', $e->getMessage());
        }
        Event::forget('eloquent.saving: '.User::class);
        $this->withExceptionHandling();

        $this->assertLoginRefusedAsThrottled('old-password');
        $this->assertTrue(Hash::check('old-password', (string) $user->fresh()?->password));
    }
}
