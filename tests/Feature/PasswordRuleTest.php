<?php

namespace Tests\Feature;

use App\Models\InvitationCode;
use App\Models\User;
use App\Rules\PasswordPolicy;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\ViewErrorBag;
use Illuminate\Testing\TestResponse;
use PHPUnit\Framework\Attributes\DataProvider;
use Symfony\Component\HttpFoundation\Response;
use Tests\TestCase;

/**
 * パスワードの決まり（8文字以上・72文字まで・使える文字は 0x21〜0x7E だけ）。
 * 登録・再設定・強制の変更・ふだんの変更の4つの道で効き、ログインには効かない
 * （3-4a の確かめることの一覧の 13・28〜30）
 */
class PasswordRuleTest extends TestCase
{
    use RefreshDatabase;

    private const OLD = 'old-password';

    private const CODE = 'abcd1234efgh5678';

    private const TOO_LONG = 'パスワードは72文字以内で入れてください。';

    private const BAD_CHARACTERS = 'パスワードに使えるのは、半角の英数字と記号です（空白は使えません）。';

    /**
     * @return array<string, array{string}>
     */
    public static function routes(): array
    {
        return [
            '登録' => ['register'],
            '再設定' => ['reset'],
            '強制の変更' => ['forced'],
            'ふだんの変更' => ['ordinary'],
        ];
    }

    /**
     * 道ごとに、そのパスワードで送る（確認の欄にも同じ値）。登録のときは、利用者はまだいない
     *
     * @return array{TestResponse<Response>, User|null}
     */
    private function send(string $route, string $password): array
    {
        if ($route === 'register') {
            $invitation = InvitationCode::factory()->create();

            return [$this->post('/register', [
                'invitation_code' => $invitation->code,
                'login_id' => 'taro',
                'name' => '太郎',
                'password' => $password,
                'password_confirmation' => $password,
            ]), null];
        }

        $user = User::factory()->withRecoveryCode(self::CODE)->create(['login_id' => 'taro', 'password' => self::OLD]);

        if ($route === 'reset') {
            return [$this->post('/password/reset', [
                'login_id' => 'taro',
                'recovery_code' => self::CODE,
                'password' => $password,
                'password_confirmation' => $password,
            ]), $user];
        }

        if ($route === 'forced') {
            $user->temporary_password_issued_at = now();
            $user->save();
        }

        return [$this->actingAs($user)->put('/password/change', [
            ...($route === 'ordinary' ? ['current_password' => self::OLD] : []),
            'password' => $password,
            'password_confirmation' => $password,
        ]), $user];
    }

    /**
     * 通ったこと：回復コードの画面へ進み、そのパスワードになった
     *
     * @param  TestResponse<Response>  $response
     */
    private function assertAccepted(TestResponse $response, ?User $user, string $password): void
    {
        $response->assertRedirect('/recovery-code')->assertSessionHasNoErrors();
        $saved = $user === null ? User::query()->sole() : $user->fresh();
        $this->assertNotNull($saved);
        $this->assertTrue(Hash::check($password, $saved->password));
    }

    /**
     * 断られたこと：パスワードの欄の誤りに $message があり、何も変わっていない
     *
     * @param  TestResponse<Response>  $response
     */
    private function assertRejected(TestResponse $response, ?User $user, string $message): void
    {
        $response->assertSessionHasErrors('password');
        $errors = session('errors');
        $this->assertInstanceOf(ViewErrorBag::class, $errors);
        $this->assertContains($message, $errors->get('password'));

        if ($user === null) {
            $this->assertSame(0, User::query()->count());
        } else {
            $this->assertTrue(Hash::check(self::OLD, (string) $user->fresh()?->password));
        }
    }

    public function test_the_lengths_are_eight_to_seventy_two(): void
    {
        $this->assertSame(8, PasswordPolicy::MIN_LENGTH);
        $this->assertSame(72, PasswordPolicy::MAX_LENGTH);
    }

    // 一覧の13：72文字ちょうどは通る
    #[DataProvider('routes')]
    public function test_seventy_two_characters_are_accepted(string $route): void
    {
        $password = str_repeat('a', 71).'!';
        [$response, $user] = $this->send($route, $password);

        $this->assertAccepted($response, $user, $password);
    }

    // 一覧の13：73文字は断る
    #[DataProvider('routes')]
    public function test_seventy_three_characters_are_rejected(string $route): void
    {
        [$response, $user] = $this->send($route, str_repeat('a', 73));

        $this->assertRejected($response, $user, self::TOO_LONG);
    }

    /**
     * 使える文字（0x21〜0x7E の94文字）を、2つのパスワードに分けて全部通す
     *
     * @return array<string, array{string, string}>
     */
    public static function allAllowedCharacters(): array
    {
        $all = implode('', array_map('chr', range(0x21, 0x7E)));

        $cases = [];
        foreach (self::routes() as $name => [$route]) {
            $cases[$name.'（前半）'] = [$route, substr($all, 0, 47)];
            $cases[$name.'（後半）'] = [$route, substr($all, 47)];
        }

        return $cases;
    }

    // 一覧の28（通る側）：半角の英数字と記号は全部使える
    #[DataProvider('allAllowedCharacters')]
    public function test_every_printable_ascii_character_is_accepted(string $route, string $password): void
    {
        [$response, $user] = $this->send($route, $password);

        $this->assertAccepted($response, $user, $password);
    }

    /**
     * @return array<string, array{string, string}>
     */
    public static function badPasswords(): array
    {
        $bad = [
            '日本語' => 'abcd1234あいう',
            '全角の英数字' => 'abcd1234ＡＢＣ１２３',
            '絵文字' => 'abcd1234😀',
            '半角の空白' => 'abcd 1234efgh',
            '全角の空白' => 'abcd　1234efgh',
            'タブ' => "abcd\t1234efgh",
            '改行' => "abcd\n1234efgh",
            '消去の符号（0x7F）' => "abcd1234\x7Fefgh",
            'ラテン文字の é' => 'abcd1234é',
        ];

        $cases = [];
        foreach (self::routes() as $name => [$route]) {
            foreach ($bad as $kind => $password) {
                $cases[$name.'：'.$kind] = [$route, $password];
            }
        }

        return $cases;
    }

    // 一覧の28
    #[DataProvider('badPasswords')]
    public function test_characters_outside_printable_ascii_are_rejected(string $route, string $password): void
    {
        [$response, $user] = $this->send($route, $password);

        $this->assertRejected($response, $user, self::BAD_CHARACTERS);
    }

    // 一覧の30：前後の空白は取られずに、使えない文字として断られる
    #[DataProvider('routes')]
    public function test_spaces_around_the_password_are_not_trimmed(string $route): void
    {
        [$response, $user] = $this->send($route, '  abcd1234efgh  ');

        $this->assertRejected($response, $user, self::BAD_CHARACTERS);
        // 取った値（abcd1234efgh）でも保存されていない
        if ($user !== null) {
            $this->assertFalse(Hash::check('abcd1234efgh', (string) $user->fresh()?->password));
        }
    }

    /**
     * @return array<string, array{string}>
     */
    public static function oldPasswords(): array
    {
        return [
            '日本語' => ['パスワードは日本語です'],
            '前後と中に空白' => [' pass word 1234 '],
            '絵文字' => ['abcd😀1234'],
            '73文字' => [str_repeat('a', 73)],
        ];
    }

    // 一覧の29：今ある利用者は、決まりの外のパスワードのままログインできる
    #[DataProvider('oldPasswords')]
    public function test_existing_users_can_log_in_with_a_password_outside_the_rule(string $password): void
    {
        $user = User::factory()->create(['login_id' => 'taro', 'password' => $password]);

        $this->post('/login', ['login_id' => 'taro', 'password' => $password])
            ->assertRedirect('/dashboard')
            ->assertSessionHasNoErrors();
        $this->assertAuthenticatedAs($user);
    }
}
