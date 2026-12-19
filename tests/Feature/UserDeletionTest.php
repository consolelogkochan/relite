<?php

namespace Tests\Feature;

use App\Models\InvitationCode;
use App\Models\User;
use App\Support\AdminCannotBeDeleted;
use App\Support\UserDeletion;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\ViewErrorBag;
use RuntimeException;
use Tests\TestCase;

/**
 * 利用者を消す処理（App\Support\UserDeletion）。何が消え、何が残るか。
 * users を指す列や表を足したら、ここにその列の扱いのテストを足す（UserDeletion の注釈の決まり）
 */
class UserDeletionTest extends TestCase
{
    use RefreshDatabase;

    /** セッションをデータベースに置く（本番と同じ。テストの既定は array） */
    private function useDatabaseSessions(): void
    {
        config(['session.driver' => 'database']);
        $this->app->make('session')->forgetDrivers();
    }

    /** 次の要求を、覚えているログインの状態を持たずに始める（ブラウザから新しく届いた要求と同じにする） */
    private function forgetInMemoryState(): void
    {
        $this->app->make('session')->forgetDrivers();
        $this->app->make('auth')->forgetGuards();
    }

    private function insertSession(string $id, int $userId): void
    {
        DB::table('sessions')->insert([
            'id' => $id,
            'user_id' => $userId,
            'ip_address' => '127.0.0.1',
            'user_agent' => 'test',
            'payload' => base64_encode(serialize([])),
            'last_activity' => now()->getTimestamp(),
        ]);
    }

    // 一覧の6
    public function test_deleting_removes_the_user_their_sessions_and_their_used_invitation_code_only(): void
    {
        $this->useDatabaseSessions();
        $taro = User::factory()->create(['login_id' => 'taro']);
        $hanako = User::factory()->create(['login_id' => 'hanako']);
        $taroCode = InvitationCode::factory()->create(['user_id' => $taro->id, 'used_at' => now()]);
        $hanakoCode = InvitationCode::factory()->create(['user_id' => $hanako->id, 'used_at' => now()]);
        $unusedCode = InvitationCode::factory()->create();
        $this->insertSession('taro-session-1', $taro->id);
        $this->insertSession('taro-session-2', $taro->id);
        $this->insertSession('hanako-session', $hanako->id);

        UserDeletion::delete($taro);

        $this->assertNull(User::query()->find($taro->id));
        $this->assertSame(0, DB::table('sessions')->where('user_id', $taro->id)->count());
        $this->assertNull(InvitationCode::query()->find($taroCode->id));

        $this->assertNotNull(User::query()->find($hanako->id));
        $this->assertTrue(DB::table('sessions')->where('id', 'hanako-session')->exists());
        $this->assertSame($hanako->id, InvitationCode::query()->find($hanakoCode->id)?->user_id);
        $unused = InvitationCode::query()->find($unusedCode->id);
        $this->assertNotNull($unused);
        $this->assertNull($unused->used_at);
    }

    // 一覧の7
    public function test_the_deleted_users_open_session_and_remember_cookie_no_longer_log_in(): void
    {
        $this->useDatabaseSessions();
        $taro = User::factory()->create(['login_id' => 'taro', 'password' => 'correct-horse']);

        $login = $this->post('/login', ['login_id' => 'taro', 'password' => 'correct-horse', 'remember' => '1']);
        $login->assertRedirect('/dashboard');
        $sessionCookie = $login->getCookie(config()->string('session.cookie'));
        $rememberCookie = $login->getCookie(Auth::guard('web')->getRecallerName());
        $this->assertNotNull($sessionCookie);
        $this->assertNotNull($rememberCookie);
        $sessionValue = (string) $sessionCookie->getValue();
        $rememberValue = (string) $rememberCookie->getValue();

        // 対照：消す前は、2つのクッキーのどちらでも入れる
        $this->forgetInMemoryState();
        $this->withCookie(config()->string('session.cookie'), $sessionValue)->get('/dashboard')->assertOk();
        $this->forgetInMemoryState();
        $this->withCookies([Auth::guard('web')->getRecallerName() => $rememberValue])
            ->withCookie(config()->string('session.cookie'), 'x')
            ->get('/dashboard')->assertOk();

        UserDeletion::delete($taro);

        $this->forgetInMemoryState();
        $this->withCookie(config()->string('session.cookie'), $sessionValue)->get('/dashboard')->assertRedirect('/login');
        $this->assertGuest();
        $this->forgetInMemoryState();
        $this->withCookies([Auth::guard('web')->getRecallerName() => $rememberValue])
            ->withCookie(config()->string('session.cookie'), 'x')
            ->get('/dashboard')->assertRedirect('/login');
        $this->assertGuest();
    }

    // 一覧の8
    public function test_the_same_login_id_can_register_again_with_a_new_invitation_code(): void
    {
        $taro = User::factory()->create(['login_id' => 'taro']);
        UserDeletion::delete($taro);
        $newCode = InvitationCode::factory()->create();

        $this->post('/register', [
            'invitation_code' => $newCode->code,
            'login_id' => 'taro',
            'name' => '新しい太郎',
            'password' => 'correct-horse',
            'password_confirmation' => 'correct-horse',
        ])->assertRedirect('/recovery-code');

        $again = User::query()->where('login_id', 'taro')->sole();
        $this->assertNotSame($taro->id, $again->id);
        $this->assertSame('新しい太郎', $again->name);
    }

    // 一覧の9
    public function test_the_invitation_code_the_deleted_user_used_cannot_register(): void
    {
        $taro = User::factory()->create(['login_id' => 'taro']);
        $taroCode = InvitationCode::factory()->create(['user_id' => $taro->id, 'used_at' => now()]);
        UserDeletion::delete($taro);

        $this->post('/register', [
            'invitation_code' => $taroCode->code,
            'login_id' => 'jiro',
            'name' => '次郎',
            'password' => 'correct-horse',
            'password_confirmation' => 'correct-horse',
        ])->assertSessionHasErrors('invitation_code');

        $errors = session('errors');
        $this->assertInstanceOf(ViewErrorBag::class, $errors);
        $this->assertSame('この招待コードは使えません。', $errors->first('invitation_code'));
        $this->assertSame(0, User::query()->count());
        $this->assertSame(0, InvitationCode::query()->count());
    }

    // 一覧の10
    public function test_a_failure_in_the_middle_deletes_nothing(): void
    {
        $this->useDatabaseSessions();
        $taro = User::factory()->create(['login_id' => 'taro']);
        $code = InvitationCode::factory()->create(['user_id' => $taro->id, 'used_at' => now()]);
        $this->insertSession('taro-session', $taro->id);

        // セッションと招待コードを消した後、users の行を消すところで失敗させる
        User::deleting(function (): void {
            throw new RuntimeException('deleting failed');
        });

        try {
            UserDeletion::delete($taro);
            $this->fail('the deletion should have thrown');
        } catch (RuntimeException $e) {
            $this->assertSame('deleting failed', $e->getMessage());
        }
        Event::forget('eloquent.deleting: '.User::class);

        $this->assertNotNull(User::query()->find($taro->id));
        $this->assertTrue(DB::table('sessions')->where('id', 'taro-session')->exists());
        $this->assertSame($taro->id, InvitationCode::query()->find($code->id)?->user_id);
    }

    // 一覧の5（消す処理の側でも断る）
    public function test_the_deletion_itself_refuses_an_admin_and_changes_nothing(): void
    {
        $this->useDatabaseSessions();
        $admin = User::factory()->admin()->create(['login_id' => 'boss']);
        $code = InvitationCode::factory()->create(['user_id' => $admin->id, 'used_at' => now()]);
        $this->insertSession('boss-session', $admin->id);

        try {
            UserDeletion::delete($admin);
            $this->fail('the deletion should have refused the admin');
        } catch (AdminCannotBeDeleted $e) {
            $this->assertSame('管理者は消せません。', $e->getMessage());
        }

        $this->assertNotNull(User::query()->find($admin->id));
        $this->assertTrue(DB::table('sessions')->where('id', 'boss-session')->exists());
        $this->assertNotNull(InvitationCode::query()->find($code->id));
    }

    // 一覧の11（消す処理の側）
    public function test_a_guest_is_deleted_the_same_way(): void
    {
        $this->useDatabaseSessions();
        $guest = User::factory()->guest()->create(['login_id' => 'guest-1']);
        $this->insertSession('guest-session', $guest->id);

        UserDeletion::delete($guest);

        $this->assertNull(User::query()->find($guest->id));
        $this->assertFalse(DB::table('sessions')->where('id', 'guest-session')->exists());
    }

    public function test_deleting_a_user_that_is_already_gone_does_nothing(): void
    {
        $taro = User::factory()->create(['login_id' => 'taro']);
        $hanako = User::factory()->create(['login_id' => 'hanako']);
        User::query()->whereKey($taro->id)->delete();

        UserDeletion::delete($taro);

        $this->assertNotNull(User::query()->find($hanako->id));
    }
}
