<?php

namespace Tests\Feature;

use App\Models\User;
use App\Support\RecoveryCode;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\ViewErrorBag;
use Inertia\Support\SessionKey;
use Inertia\Testing\AssertableInertia as Assert;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/**
 * プロフィールの画面と処理、ふだんのパスワードの変更（3-4a の確かめることの一覧の 2〜5・7〜10・12・16〜18）
 */
class ProfileTest extends TestCase
{
    use RefreshDatabase;

    private const PASSWORD = 'old-password';

    private const CODE = 'abcd1234efgh5678';

    private function makeUser(string $loginId = 'taro'): User
    {
        return User::factory()
            ->withRecoveryCode(self::CODE)
            ->create(['login_id' => $loginId, 'name' => '太郎', 'password' => self::PASSWORD]);
    }

    /**
     * 仮のパスワードを発行された直後の利用者（印が立っている）
     */
    private function makeFlaggedUser(): User
    {
        $user = $this->makeUser();
        $user->temporary_password_issued_at = now();
        $user->save();

        return $user;
    }

    /**
     * ふだんの変更の入力
     *
     * @param  array<string, mixed>  $override
     * @return array<string, mixed>
     */
    private function changeInput(array $override = []): array
    {
        return [
            'current_password' => self::PASSWORD,
            'password' => 'new-password',
            'password_confirmation' => 'new-password',
            ...$override,
        ];
    }

    /**
     * 守る列の、データベースの今の値
     *
     * @return array<string, mixed>
     */
    private function stored(User $user): array
    {
        $fresh = $user->fresh();
        $this->assertNotNull($fresh);

        $stored = [];
        foreach (['name', 'share_id', 'password', 'recovery_code_hash', 'remember_token', 'temporary_password_issued_at'] as $column) {
            $stored[$column] = $fresh->getRawOriginal($column);
        }

        return $stored;
    }

    private function firstError(string $field): string
    {
        $errors = session('errors');
        $this->assertInstanceOf(ViewErrorBag::class, $errors);

        return (string) $errors->first($field);
    }

    // 一覧の2
    public function test_the_profile_page_shows_the_login_id_the_name_and_the_share_id(): void
    {
        $user = $this->makeUser();

        $this->actingAs($user)->get('/profile')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Profile')
                ->where('loginId', 'taro')
                ->where('shareId', $user->share_id)
                ->where('requiresCurrentPassword', true)
                // すべての画面に渡すものは、今までどおり表示の名前だけ
                ->where('auth.user', ['name' => '太郎']));
    }

    // 一覧の3
    public function test_the_name_can_be_changed_and_the_dashboard_gets_the_new_name(): void
    {
        $user = $this->makeUser();

        $this->actingAs($user)->put('/profile/name', ['name' => '　花子　'])
            ->assertRedirect('/profile')
            ->assertSessionHasNoErrors();

        $this->assertSame('花子', $user->fresh()?->name);
        $flash = session()->get(SessionKey::FLASH_DATA);
        $this->assertIsArray($flash);
        $this->assertSame('表示の名前を変えました。', $flash['status'] ?? null);

        $this->actingAs($user)->get('/dashboard')
            ->assertInertia(fn (Assert $page) => $page->where('auth.user', ['name' => '花子']));
    }

    // 一覧の4（境目：50文字は通る）
    public function test_a_name_of_fifty_characters_is_accepted(): void
    {
        $user = $this->makeUser();

        $this->actingAs($user)->put('/profile/name', ['name' => str_repeat('あ', 50)])->assertSessionHasNoErrors();

        $this->assertSame(str_repeat('あ', 50), $user->fresh()?->name);
    }

    /**
     * @return array<string, array{mixed, string}>
     */
    public static function invalidNames(): array
    {
        return [
            '空' => ['', '表示の名前を入れてください。'],
            '空白だけ' => ['   ', '表示の名前を入れてください。'],
            '全角の空白だけ' => ['　　', '表示の名前を入れてください。'],
            '51文字' => [str_repeat('あ', 51), '表示の名前は50文字以内で入れてください。'],
            '文字でない' => [['太郎'], '表示の名前は文字で入れてください。'],
        ];
    }

    // 一覧の4
    #[DataProvider('invalidNames')]
    public function test_an_invalid_name_changes_nothing_and_gives_a_japanese_error(mixed $name, string $message): void
    {
        $user = $this->makeUser();
        $before = $this->stored($user);

        $this->actingAs($user)->put('/profile/name', ['name' => $name])
            ->assertSessionHasErrors(['name' => $message]);

        $this->assertSame($before, $this->stored($user));
    }

    // 一覧の5
    public function test_regenerating_the_share_id_saves_a_new_twelve_character_id_and_the_old_one_finds_nobody(): void
    {
        $user = $this->makeUser();
        $old = $user->share_id;

        $this->actingAs($user)->post('/profile/share-id')->assertRedirect('/profile');

        $new = $user->fresh()?->share_id;
        $this->assertIsString($new);
        $this->assertMatchesRegularExpression('/\A[a-z0-9]{12}\z/', $new);
        $this->assertNotSame($old, $new);
        // 共有ID で利用者を探す処理はまだ無い（4-1 で作る）ので、データベースで完全一致を問う
        $this->assertFalse(User::query()->where('share_id', $old)->exists());
        $this->assertSame($user->id, User::query()->where('share_id', $new)->sole()->id);

        $flash = session()->get(SessionKey::FLASH_DATA);
        $this->assertIsArray($flash);
        $this->assertSame('共有IDを作り直しました。前の共有IDは、もう使えません。', $flash['status'] ?? null);
        $this->actingAs($user)->get('/profile')
            ->assertInertia(fn (Assert $page) => $page->where('shareId', $new));
    }

    // 一覧の18：名前の変更と共有ID の作り直しは、今のパスワードを尋ねない（送らなくても通り、違う値を送っても通る）
    public function test_changing_the_name_and_the_share_id_does_not_ask_for_the_current_password(): void
    {
        $user = $this->makeUser();
        $old = $user->share_id;

        $this->actingAs($user)->put('/profile/name', ['name' => '花子'])->assertSessionHasNoErrors();
        $this->actingAs($user)->put('/profile/name', ['name' => '次郎', 'current_password' => 'wrong'])->assertSessionHasNoErrors();
        $this->actingAs($user)->post('/profile/share-id')->assertSessionHasNoErrors();

        $fresh = $user->fresh();
        $this->assertNotNull($fresh);
        $this->assertSame('次郎', $fresh->name);
        $this->assertNotSame($old, $fresh->share_id);
        $this->assertTrue(Hash::check(self::PASSWORD, $fresh->password));
    }

    // 一覧の7（3-3c の強制のときと同じ流れ）
    public function test_an_ordinary_change_makes_a_new_recovery_code_ends_all_sessions_and_logs_out(): void
    {
        config(['session.driver' => 'database']);
        $this->app->make('session')->forgetDrivers();
        $user = $this->makeUser();
        $user->setRememberToken('remember-token-before');
        $user->save();
        DB::table('sessions')->insert([
            ['id' => 'other-device', 'user_id' => $user->id, 'payload' => '', 'last_activity' => time()],
            ['id' => 'someone-else', 'user_id' => User::factory()->create()->id, 'payload' => '', 'last_activity' => time()],
        ]);

        $this->actingAs($user)->put('/password/change', $this->changeInput())->assertRedirect('/recovery-code');

        $user->refresh();
        $this->assertTrue(Hash::check('new-password', $user->password));
        $this->assertFalse(Hash::check(self::CODE, (string) $user->recovery_code_hash));
        $this->assertNotSame('remember-token-before', $user->getRememberToken());
        $this->assertFalse(DB::table('sessions')->where('id', 'other-device')->exists());
        $this->assertTrue(DB::table('sessions')->where('id', 'someone-else')->exists());
        $this->assertGuest();

        $flash = session()->get(SessionKey::FLASH_DATA);
        $this->assertIsArray($flash);
        $this->assertIsString($flash['recoveryCode'] ?? null);
        $this->assertTrue(Hash::check(RecoveryCode::normalize($flash['recoveryCode']), (string) $user->recovery_code_hash));

        // 回復コードの画面 → ログインの画面の知らせ → 新しいパスワードでだけ入れる
        $this->get('/recovery-code')->assertInertia(fn (Assert $page) => $page
            ->component('RecoveryCode')
            ->hasFlash('recoveryCode', $flash['recoveryCode'])
            ->where('next', ['href' => '/login', 'label' => 'ログインの画面へ']));
        $this->get('/login')->assertInertia(fn (Assert $page) => $page
            ->where('status', 'パスワードを再設定しました。新しいパスワードでログインしてください。'));
        $this->post('/login', ['login_id' => 'taro', 'password' => self::PASSWORD])->assertSessionHasErrors('login_id');
        $this->post('/login', ['login_id' => 'taro', 'password' => 'new-password'])->assertRedirect('/dashboard');
    }

    /**
     * @return array<string, array{array<string, mixed>, string}>
     */
    public static function wrongCurrentPasswords(): array
    {
        return [
            '違う' => [['current_password' => 'wrong-password'], '今のパスワードが違います。'],
            '空' => [['current_password' => ''], '今のパスワードを入れてください。'],
            '送らない' => [['current_password' => null], '今のパスワードを入れてください。'],
        ];
    }

    /**
     * 一覧の8
     *
     * @param  array<string, mixed>  $override
     */
    #[DataProvider('wrongCurrentPasswords')]
    public function test_a_wrong_or_empty_current_password_changes_nothing(array $override, string $message): void
    {
        $user = $this->makeUser();
        $before = $this->stored($user);

        $this->actingAs($user)->put('/password/change', array_filter($this->changeInput($override), fn ($v) => $v !== null))
            ->assertSessionHasErrors('current_password');

        $this->assertSame($message, $this->firstError('current_password'));
        $this->assertSame($before, $this->stored($user));
        $this->assertAuthenticatedAs($user);
    }

    // 一覧の9
    public function test_after_five_wrong_current_passwords_even_the_right_one_is_refused_for_a_while(): void
    {
        $user = $this->makeUser();
        $before = $this->stored($user);

        for ($i = 0; $i < 5; $i++) {
            $this->actingAs($user)->put('/password/change', $this->changeInput(['current_password' => 'wrong-'.$i]))
                ->assertSessionHasErrors(['current_password' => '今のパスワードが違います。']);
        }

        $this->actingAs($user)->put('/password/change', $this->changeInput())->assertSessionHasErrors('current_password');
        $this->assertMatchesRegularExpression(
            '/\A今のパスワードの間違いが続きました。15分後にもう一度お試しください。\z/u',
            $this->firstError('current_password'),
        );
        $this->assertSame($before, $this->stored($user));

        // 数えはログインとは分かれている（ログインはできる）
        $this->post('/logout');
        $this->post('/login', ['login_id' => 'taro', 'password' => self::PASSWORD])->assertRedirect('/dashboard');
    }

    // 一覧の9（成功したら数えを消す）
    public function test_a_right_current_password_clears_the_count(): void
    {
        $user = $this->makeUser();

        for ($i = 0; $i < 4; $i++) {
            $this->actingAs($user)->put('/password/change', $this->changeInput(['current_password' => 'wrong-'.$i]));
        }
        // 今のパスワードは合っているが、新しいパスワードが短い（変わらない。数えは消える）
        $this->actingAs($user)->put('/password/change', $this->changeInput(['password' => 'short', 'password_confirmation' => 'short']))
            ->assertSessionHasErrors('password')
            ->assertSessionDoesntHaveErrors('current_password');

        for ($i = 0; $i < 4; $i++) {
            $this->actingAs($user)->put('/password/change', $this->changeInput(['current_password' => 'again-'.$i]));
        }
        $this->actingAs($user)->put('/password/change', $this->changeInput())->assertRedirect('/recovery-code');
    }

    // 一覧の10
    public function test_an_ordinary_change_to_the_same_password_is_refused_with_its_own_message(): void
    {
        $user = $this->makeUser();
        $before = $this->stored($user);

        $this->actingAs($user)->put('/password/change', $this->changeInput(['password' => self::PASSWORD, 'password_confirmation' => self::PASSWORD]))
            ->assertSessionHasErrors('password');

        $this->assertSame('今のパスワードと同じパスワードにはできません。', $this->firstError('password'));
        $this->assertSame($before, $this->stored($user));
    }

    // 一覧の10：今のパスワードが違うときは、「同じです」の誤りで今のパスワードを当てさせない
    public function test_the_same_password_message_does_not_reveal_the_current_password_when_it_is_wrong(): void
    {
        $user = $this->makeUser();

        $this->actingAs($user)->put('/password/change', $this->changeInput([
            'current_password' => 'wrong-password',
            'password' => self::PASSWORD,
            'password_confirmation' => self::PASSWORD,
        ]))->assertSessionHasErrors('current_password');

        $this->assertSame('', $this->firstError('password'));
    }

    /**
     * 一覧の12：印の無い人は、画面から何を送っても今のパスワードを飛ばせない
     *
     * @return array<string, array{array<string, mixed>}>
     */
    public static function attemptsToSkipTheCurrentPassword(): array
    {
        return [
            '欄を送らない' => [['current_password' => null]],
            '強制だと名乗る' => [['current_password' => null, 'forced' => '1', 'requiresCurrentPassword' => '0', 'must_change_password' => '1']],
            '欄を空にして名乗る' => [['current_password' => '', 'forced' => 'true']],
        ];
    }

    /**
     * @param  array<string, mixed>  $override
     */
    #[DataProvider('attemptsToSkipTheCurrentPassword')]
    public function test_users_without_the_mark_cannot_skip_the_current_password(array $override): void
    {
        $user = $this->makeUser();
        $before = $this->stored($user);

        $this->actingAs($user)->put('/password/change', array_filter($this->changeInput($override), fn ($v) => $v !== null))
            ->assertSessionHasErrors(['current_password' => '今のパスワードを入れてください。']);

        $this->assertSame($before, $this->stored($user));
        $this->assertAuthenticatedAs($user);
    }

    // 一覧の16：印が立っている人は、プロフィールの画面と処理に入れない（関所が変える画面へ送る）
    public function test_a_flagged_user_is_sent_to_the_change_page_from_every_profile_route(): void
    {
        $user = $this->makeFlaggedUser();
        $before = $this->stored($user);

        $this->actingAs($user)->get('/profile')->assertRedirect('/password/change');
        $this->actingAs($user)->put('/profile/name', ['name' => '花子'])->assertRedirect('/password/change');
        $this->actingAs($user)->post('/profile/share-id')->assertRedirect('/password/change');

        $this->assertSame($before, $this->stored($user));
    }

    // 一覧の17
    public function test_logged_out_people_are_sent_to_the_login_page_from_every_profile_route(): void
    {
        $user = $this->makeUser();
        $before = $this->stored($user);

        $this->get('/profile')->assertRedirect('/login');
        $this->put('/profile/name', ['name' => '花子'])->assertRedirect('/login');
        $this->post('/profile/share-id')->assertRedirect('/login');

        $this->assertSame($before, $this->stored($user));
    }
}
