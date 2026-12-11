<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Log\Events\MessageLogged;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;
use Inertia\Support\SessionKey;
use Inertia\Testing\AssertableInertia as Assert;
use RuntimeException;
use Tests\TestCase;

/**
 * 管理者の画面からの仮のパスワードの発行（確かめることの一覧の 1〜4・6〜9・15）
 */
class TemporaryPasswordTest extends TestCase
{
    use RefreshDatabase;

    /**
     * 守る列の、データベースの今の値（読み直した生の値。日時も文字で比べる）
     *
     * @param  list<string>  $columns
     * @return array<string, mixed>
     */
    private function stored(User $user, array $columns = ['password', 'recovery_code_hash', 'remember_token', 'temporary_password_issued_at']): array
    {
        $fresh = $user->fresh();
        $this->assertNotNull($fresh);

        $stored = [];
        foreach ($columns as $column) {
            $stored[$column] = $fresh->getRawOriginal($column);
        }

        return $stored;
    }

    /** テストのための回復コード（区切りの無い形） */
    private const CODE = 'abcd1234efgh5678';

    private function makeMember(string $loginId = 'taro'): User
    {
        return User::factory()
            ->withRecoveryCode(self::CODE)
            ->create(['login_id' => $loginId, 'password' => 'old-password']);
    }

    /**
     * 発行して、flash に入った仮のパスワードの平文を返す
     */
    private function issue(User $admin, string $loginId = 'taro'): string
    {
        $this->actingAs($admin)->post("/admin/users/{$loginId}/temporary-password")->assertRedirect('/admin');

        $flash = session()->get(SessionKey::FLASH_DATA);
        $this->assertIsArray($flash);
        $issued = $flash['temporaryPassword'] ?? null;
        $this->assertIsArray($issued);
        $this->assertSame($loginId, $issued['loginId'] ?? null);
        $this->assertIsString($issued['value'] ?? null);

        return $issued['value'];
    }

    private function useDatabaseSessions(): void
    {
        config(['session.driver' => 'database']);
        $this->app->make('session')->forgetDrivers();
    }

    // 3-3c の一覧の1
    public function test_an_admin_can_issue_a_temporary_password_and_it_is_shown_only_once(): void
    {
        $admin = User::factory()->admin()->create();
        $this->makeMember();

        $value = $this->issue($admin);

        // RandomCode の文字（小文字の英字と数字）で16文字（区切らない）
        $this->assertMatchesRegularExpression('/\A[a-z0-9]{16}\z/', $value);

        $this->actingAs($admin)->get('/admin')
            ->assertInertia(fn (Assert $page) => $page
                ->component('Admin')
                ->hasFlash('temporaryPassword', ['loginId' => 'taro', 'value' => $value]));

        // 読み込み直すと、もう出ない
        $this->actingAs($admin)->get('/admin')
            ->assertInertia(fn (Assert $page) => $page->component('Admin')->missingFlash('temporaryPassword'));
    }

    // 3-3c の一覧の2
    public function test_issuing_overwrites_the_password_sets_the_mark_clears_the_recovery_code_and_ends_all_sessions(): void
    {
        Carbon::setTestNow('2026-12-08 05:30:00');
        $this->useDatabaseSessions();
        $admin = User::factory()->admin()->create();
        $member = $this->makeMember();
        $member->setRememberToken('remember-token-before');
        $member->save();
        DB::table('sessions')->insert([
            ['id' => 'member-device-1', 'user_id' => $member->id, 'payload' => '', 'last_activity' => time()],
            ['id' => 'member-device-2', 'user_id' => $member->id, 'payload' => '', 'last_activity' => time()],
            ['id' => 'someone-else', 'user_id' => User::factory()->create()->id, 'payload' => '', 'last_activity' => time()],
        ]);

        $value = $this->issue($admin);

        $member->refresh();
        $this->assertTrue(Hash::check($value, $member->password));
        $this->assertTrue($member->mustChangePassword());
        $this->assertSame('2026-12-08 05:30:00', $member->temporary_password_issued_at?->toDateTimeString());
        $this->assertNull($member->recovery_code_hash);
        $this->assertNotSame('remember-token-before', $member->getRememberToken());
        $this->assertSame(0, DB::table('sessions')->where('user_id', $member->id)->count());
        $this->assertTrue(DB::table('sessions')->where('id', 'someone-else')->exists());
    }

    // 3-3c の一覧の2（1つのトランザクション）
    public function test_when_saving_fails_nothing_changes_and_no_value_is_shown(): void
    {
        $this->useDatabaseSessions();
        $admin = User::factory()->admin()->create();
        $member = $this->makeMember();
        $before = $this->stored($member);
        DB::table('sessions')->insert(['id' => 'member-device', 'user_id' => $member->id, 'payload' => '', 'last_activity' => time()]);

        // 保存の直前で失敗させる（セッションの行は、その前に消している）
        User::saving(function (User $user) use ($member): void {
            if ($user->is($member)) {
                throw new RuntimeException('保存の失敗');
            }
        });

        $this->withoutExceptionHandling();
        try {
            $this->actingAs($admin)->post('/admin/users/taro/temporary-password');
            $this->fail('例外が出なかった');
        } catch (RuntimeException $e) {
            $this->assertSame('保存の失敗', $e->getMessage());
        }

        $this->assertSame($before, $this->stored($member));
        $this->assertTrue(DB::table('sessions')->where('id', 'member-device')->exists());
        $this->assertArrayNotHasKey('temporaryPassword', (array) session()->get(SessionKey::FLASH_DATA, []));
    }

    // 3-3c の一覧の3
    public function test_the_plain_value_is_not_left_in_the_database_or_the_log(): void
    {
        $this->useDatabaseSessions();
        config(['session.encrypt' => true]);
        $logged = [];
        Event::listen(MessageLogged::class, function (MessageLogged $event) use (&$logged): void {
            $logged[] = $event->message.' '.json_encode($event->context);
        });
        $admin = User::factory()->admin()->create();
        $this->makeMember();

        $value = $this->issue($admin);
        Log::info('テストの見本の1行（ログを拾えていることの対照）');

        // データベースの全部の表の全部の行に、平文が無い。セッションの行は、base64 を戻してから見る
        foreach (Schema::getTableListing(schemaQualified: false) as $table) {
            foreach (DB::table($table)->get() as $row) {
                $text = json_encode($row, JSON_UNESCAPED_UNICODE);
                $this->assertIsString($text);
                $this->assertStringNotContainsString($value, $text, "表 {$table} に平文がある");
                if ($table === 'sessions') {
                    $this->assertIsString($row->payload);
                    $payload = base64_decode($row->payload, true);
                    $this->assertIsString($payload);
                    $this->assertStringNotContainsString($value, $payload, 'セッションに平文がある');
                }
            }
        }
        // 発行した要求のセッションが、データベースに書かれていること（上の走査が空回りでないこと）
        $this->assertGreaterThan(0, DB::table('sessions')->count());

        $this->assertNotEmpty($logged);
        foreach ($logged as $line) {
            $this->assertStringNotContainsString($value, $line);
        }
    }

    // 3-3c の一覧の4
    public function test_reissuing_makes_the_previous_temporary_password_unusable(): void
    {
        $admin = User::factory()->admin()->create();
        $member = $this->makeMember();

        $first = $this->issue($admin);
        $second = $this->issue($admin);

        $this->assertNotSame($first, $second);
        $member->refresh();
        $this->assertFalse(Hash::check($first, $member->password));
        $this->assertTrue(Hash::check($second, $member->password));

        $this->post('/logout');
        $this->post('/login', ['login_id' => 'taro', 'password' => $first])->assertSessionHasErrors('login_id');
        $this->assertGuest();
        $this->post('/login', ['login_id' => 'taro', 'password' => $second])->assertRedirect('/dashboard');
        $this->assertAuthenticatedAs($member);
    }

    // 3-3c の一覧の6
    public function test_issuing_to_an_admin_is_refused(): void
    {
        $admin = User::factory()->admin()->create();
        $other = User::factory()->admin()->withRecoveryCode(self::CODE)->create(['login_id' => 'boss2', 'password' => 'old-password']);
        $before = $this->stored($other);

        $this->actingAs($admin)->post('/admin/users/boss2/temporary-password')->assertForbidden();
        $this->actingAs($admin)->post("/admin/users/{$admin->login_id}/temporary-password")->assertForbidden();

        $this->assertSame($before, $this->stored($other));
        $this->assertFalse((bool) $admin->fresh()?->mustChangePassword());
    }

    // 3-3c の一覧の7
    public function test_non_admins_and_logged_out_people_cannot_issue(): void
    {
        $member = $this->makeMember();
        $before = $this->stored($member);

        $this->post('/admin/users/taro/temporary-password')->assertRedirect('/login');
        $this->actingAs(User::factory()->create())->post('/admin/users/taro/temporary-password')->assertForbidden();
        // 管理者でない人には、居ないログインID でも 403（居る・居ないが分からない）
        $this->actingAs(User::factory()->create())->post('/admin/users/nobody/temporary-password')->assertForbidden();

        $this->assertSame($before, $this->stored($member));
    }

    // 3-3c の一覧の8
    public function test_guests_and_unknown_login_ids_get_404(): void
    {
        $admin = User::factory()->admin()->create();
        $guest = User::factory()->guest()->create(['login_id' => 'guest1']);
        $before = $this->stored($guest);

        $this->actingAs($admin)->post('/admin/users/guest1/temporary-password')->assertNotFound();
        $this->actingAs($admin)->post('/admin/users/nobody/temporary-password')->assertNotFound();

        $this->assertSame($before, $this->stored($guest));
    }

    // 3-3c の一覧の9
    public function test_the_user_list_shows_the_issued_time_while_waiting_for_the_change(): void
    {
        Carbon::setTestNow('2026-12-08 05:30:00');
        $admin = User::factory()->admin()->create(['created_at' => Carbon::parse('2026-11-01 09:00:00')]);
        $this->makeMember();

        $this->issue($admin);

        $this->actingAs($admin)->get('/admin')
            ->assertInertia(fn (Assert $page) => $page
                ->where('users.0.loginId', 'taro')
                ->where('users.0.temporaryPasswordIssuedAt', '2026-12-08T05:30:00+00:00')
                ->where('users.1.temporaryPasswordIssuedAt', null));
    }

    // 3-3c の一覧の15
    public function test_after_issuing_the_old_password_and_the_old_recovery_code_do_not_work(): void
    {
        $admin = User::factory()->admin()->create();
        $member = $this->makeMember();

        $this->issue($admin);
        $this->post('/logout');

        $this->post('/login', ['login_id' => 'taro', 'password' => 'old-password'])->assertSessionHasErrors('login_id');
        $this->assertGuest();

        $this->post('/password/reset', [
            'login_id' => 'taro',
            'recovery_code' => self::CODE,
            'password' => 'new-password',
            'password_confirmation' => 'new-password',
        ])->assertSessionHasErrors(['login_id' => 'ログインIDか回復コードが違います。']);
        $this->assertFalse(Hash::check('new-password', (string) $member->fresh()?->password));
    }
}
