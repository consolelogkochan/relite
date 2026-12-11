<?php

namespace Tests\Feature;

use App\Http\Middleware\RequirePasswordChange;
use App\Models\User;
use App\Support\RecoveryCode;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Routing\Route;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Route as RouteFacade;
use Illuminate\Support\ViewErrorBag;
use Inertia\Support\SessionKey;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/**
 * 変更の強制の関所と、パスワードを変える画面・処理（確かめることの一覧の 10〜14・16・19）
 */
class PasswordChangeTest extends TestCase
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

    /** テストのための仮のパスワード（発行の処理は TemporaryPasswordTest で確かめる） */
    private const TEMPORARY = 'temp1234abcd5678';

    /**
     * 仮のパスワードを発行された直後の利用者（発行の処理と同じ状態：印が立ち、回復コードが無い）
     */
    private function makeFlaggedUser(string $loginId = 'taro'): User
    {
        $user = User::factory()->create(['login_id' => $loginId, 'password' => self::TEMPORARY]);
        $user->temporary_password_issued_at = now();
        $user->save();

        return $user;
    }

    /**
     * @param  array<string, string>  $override
     * @return array<string, string>
     */
    private function input(array $override = []): array
    {
        return [
            'password' => 'new-password',
            'password_confirmation' => 'new-password',
            ...$override,
        ];
    }

    private function firstError(string $field): string
    {
        $errors = session('errors');
        $this->assertInstanceOf(ViewErrorBag::class, $errors);

        return (string) $errors->first($field);
    }

    // 3-3c の一覧の10
    public function test_logging_in_with_the_temporary_password_leads_to_the_change_page(): void
    {
        $this->makeFlaggedUser();

        $this->post('/login', ['login_id' => 'taro', 'password' => self::TEMPORARY])->assertRedirect('/dashboard');
        $this->get('/dashboard')->assertRedirect('/password/change');
        $this->get('/password/change')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('PasswordChange'));
    }

    // 3-3c の一覧の11：入口の一覧から、web の組の入口を全部取り、許す一覧のほかは全部、変える画面へ送られることを見る
    public function test_every_web_route_except_the_allowed_ones_sends_a_flagged_user_to_the_change_page(): void
    {
        $user = $this->makeFlaggedUser();
        // 管理者でも同じ（管理者の画面にも入れない）
        $user->is_admin = true;
        $user->save();
        $checked = [];

        foreach (RouteFacade::getRoutes()->getRoutes() as $route) {
            /** @var Route $route */
            if (! in_array('web', $route->gatherMiddleware(), true)) {
                continue;
            }
            if (in_array($route->getName(), RequirePasswordChange::ALLOWED_ROUTES, true)) {
                continue;
            }

            // 入口の変数（{loginId} など）は、仮の値で埋める
            $uri = '/'.ltrim((string) preg_replace('/\{[^}]+\}/', 'x', $route->uri()), '/');

            foreach (array_diff($route->methods(), ['HEAD']) as $method) {
                $this->actingAs($user)->call($method, $uri)->assertRedirect('/password/change');
                $checked[] = "{$method} {$uri}";
            }
        }

        // 一覧が空回りしていないこと（今ある入口が入っている）
        foreach (['GET /', 'GET /dashboard', 'GET /admin', 'POST /admin/invitation-codes', 'POST /admin/users/x/temporary-password', 'GET /recovery-code', 'GET /login', 'POST /password/reset'] as $expected) {
            $this->assertContains($expected, $checked);
        }
        // 関所の中では何も変わっていない
        $this->assertSame(0, DB::table('invitation_codes')->count());
        $this->assertTrue((bool) $user->fresh()?->mustChangePassword());
    }

    /**
     * 3-3c の一覧の11：関所の許す一覧が、ちょうどこの3つであること（数も並びも）。
     * 許す一覧を変えるときは、このテストも直す（意識して変えるため。外す側を叩くテストは、通す側に足された入口を見逃すため）
     */
    public function test_the_allowed_routes_of_the_gate_are_exactly_the_change_page_the_change_and_logout(): void
    {
        $this->assertSame(
            ['password.change', 'password.change.update', 'logout'],
            RequirePasswordChange::ALLOWED_ROUTES,
        );
    }

    // 3-3c の一覧の11（ログアウトはできる）
    public function test_a_flagged_user_can_log_out(): void
    {
        $user = $this->makeFlaggedUser();

        $this->actingAs($user)->post('/logout')->assertRedirect('/');
        $this->assertGuest();
    }

    // 3-3c の一覧の12
    public function test_changing_lowers_the_mark_makes_a_new_recovery_code_ends_all_sessions_and_logs_out(): void
    {
        config(['session.driver' => 'database']);
        $this->app->make('session')->forgetDrivers();
        $user = $this->makeFlaggedUser();
        $user->setRememberToken('remember-token-before');
        $user->save();
        DB::table('sessions')->insert([
            ['id' => 'other-device', 'user_id' => $user->id, 'payload' => '', 'last_activity' => time()],
            ['id' => 'someone-else', 'user_id' => User::factory()->create()->id, 'payload' => '', 'last_activity' => time()],
        ]);

        // 今のパスワードは送らない（尋ねない）
        $this->actingAs($user)->put('/password/change', $this->input())->assertRedirect('/recovery-code');

        $user->refresh();
        $this->assertTrue(Hash::check('new-password', $user->password));
        $this->assertFalse($user->mustChangePassword());
        $this->assertNotSame('remember-token-before', $user->getRememberToken());
        $this->assertFalse(DB::table('sessions')->where('id', 'other-device')->exists());
        $this->assertTrue(DB::table('sessions')->where('id', 'someone-else')->exists());
        $this->assertGuest();

        $flash = session()->get(SessionKey::FLASH_DATA);
        $this->assertIsArray($flash);
        $this->assertIsString($flash['recoveryCode'] ?? null);
        $this->assertMatchesRegularExpression('/\A[a-z0-9]{4}(-[a-z0-9]{4}){3}\z/', $flash['recoveryCode']);
        $this->assertTrue(Hash::check(RecoveryCode::normalize($flash['recoveryCode']), (string) $user->recovery_code_hash));
    }

    // 3-3c の一覧の13
    public function test_rejected_passwords_change_nothing_and_give_japanese_errors(): void
    {
        $user = $this->makeFlaggedUser();
        $before = $this->stored($user);

        $this->actingAs($user)->put('/password/change', $this->input(['password_confirmation' => 'other-password']))
            ->assertSessionHasErrors(['password' => 'パスワードが確認の欄と一致しません。']);
        $this->actingAs($user)->put('/password/change', $this->input(['password' => 'short', 'password_confirmation' => 'short']))
            ->assertSessionHasErrors(['password' => 'パスワードは8文字以上で入れてください。']);
        $this->actingAs($user)->put('/password/change', $this->input(['password' => self::TEMPORARY, 'password_confirmation' => self::TEMPORARY]))
            ->assertSessionHasErrors('password');
        $this->assertSame('仮のパスワードと同じパスワードにはできません。', $this->firstError('password'));

        $this->assertSame($before, $this->stored($user));
        $this->assertAuthenticatedAs($user);
    }

    // 3-3c の一覧の14
    public function test_after_changing_only_the_new_password_works_and_other_pages_open(): void
    {
        $user = $this->makeFlaggedUser();
        $this->actingAs($user)->put('/password/change', $this->input())->assertRedirect('/recovery-code');

        $this->post('/login', ['login_id' => 'taro', 'password' => self::TEMPORARY])->assertSessionHasErrors('login_id');
        $this->assertGuest();

        $this->post('/login', ['login_id' => 'taro', 'password' => 'new-password'])->assertRedirect('/dashboard');
        $this->assertAuthenticatedAs($user);
        $this->get('/dashboard')->assertOk()->assertInertia(fn (Assert $page) => $page->component('Dashboard'));
        $this->get('/')->assertOk();
    }

    // 3-3c の一覧の16
    public function test_users_without_the_mark_are_sent_to_the_dashboard_and_nothing_changes(): void
    {
        $user = User::factory()->withRecoveryCode('abcd1234efgh5678')->create(['password' => 'old-password']);
        $before = $this->stored($user);

        $this->actingAs($user)->get('/password/change')->assertRedirect('/dashboard');
        $this->actingAs($user)->put('/password/change', $this->input())->assertRedirect('/dashboard');
        // 規則に合わない入力でも、誤りの文を返さずにダッシュボードへ
        $this->actingAs($user)->put('/password/change', $this->input(['password' => 'short']))
            ->assertRedirect('/dashboard')
            ->assertSessionHasNoErrors();

        $this->assertSame($before, $this->stored($user));
        $this->assertAuthenticatedAs($user);
    }

    // 3-3c の一覧の16（ログインしていない人はログインの画面へ）
    public function test_logged_out_people_are_sent_to_the_login_page(): void
    {
        $this->get('/password/change')->assertRedirect('/login');
        $this->put('/password/change', $this->input())->assertRedirect('/login');
    }

    // 3-3c の一覧の19
    public function test_the_flow_after_changing_is_the_same_as_after_a_reset(): void
    {
        $user = $this->makeFlaggedUser();

        $this->actingAs($user)->put('/password/change', $this->input())->assertRedirect('/recovery-code');
        $flash = session()->get(SessionKey::FLASH_DATA);
        $this->assertIsArray($flash);

        $this->get('/recovery-code')->assertInertia(fn (Assert $page) => $page
            ->component('RecoveryCode')
            ->hasFlash('recoveryCode', $flash['recoveryCode'])
            ->where('next', ['href' => '/login', 'label' => 'ログインの画面へ']));

        $this->get('/login')->assertInertia(fn (Assert $page) => $page
            ->component('Login')
            ->where('status', 'パスワードを再設定しました。新しいパスワードでログインしてください。'));

        $this->post('/login', ['login_id' => 'taro', 'password' => 'new-password'])->assertRedirect('/dashboard');
        $this->get('/dashboard')->assertOk()->assertInertia(fn (Assert $page) => $page->component('Dashboard'));
    }
}
