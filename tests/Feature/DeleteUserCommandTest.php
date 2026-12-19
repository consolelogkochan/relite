<?php

namespace Tests\Feature;

use App\Models\InvitationCode;
use App\Models\User;
use App\Support\Terminal;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Illuminate\Testing\PendingCommand;
use Tests\TestCase;

/**
 * admin:delete-user（利用者を1人消すコマンド）。消す中身は UserDeletionTest
 */
class DeleteUserCommandTest extends TestCase
{
    use RefreshDatabase;

    private const ASK_RETYPE = '消すなら、ログインIDをもう一度打ってください';

    protected function setUp(): void
    {
        parent::setUp();

        // テストを動かす入力は端末ではないので、ふだんは端末があることにする
        $this->terminal(true);
    }

    /** コマンドが受け取る「入力が端末か」の答えを差し替える */
    private function terminal(bool $interactive): void
    {
        $this->app->instance(Terminal::class, new class($interactive) extends Terminal
        {
            public function __construct(private bool $interactive) {}

            public function inputIsInteractive(): bool
            {
                return $this->interactive;
            }
        });
    }

    private function makeUser(string $loginId = 'taro'): User
    {
        $user = User::factory()->create(['login_id' => $loginId, 'name' => '太郎']);
        $user->created_at = Carbon::parse('2026-12-01 10:00:00');
        $user->save();

        return $user;
    }

    /**
     * artisan() の戻りの型は PendingCommand|int なので、PendingCommand に絞る（Larastan のため）
     */
    private function deleteCommand(string $loginId): PendingCommand
    {
        $command = $this->artisan('admin:delete-user', ['login_id' => $loginId]);
        $this->assertInstanceOf(PendingCommand::class, $command);

        return $command;
    }

    // 一覧の1
    public function test_the_command_shows_the_user_asks_to_retype_the_login_id_and_deletes(): void
    {
        $user = $this->makeUser();
        InvitationCode::factory()->create(['user_id' => $user->id, 'used_at' => now()]);

        $this->deleteCommand('TARO')
            ->expectsOutput('消す利用者：')
            ->expectsOutput('  ログインID：taro')
            ->expectsOutput('  登録日：2026-12-01')
            ->expectsQuestion(self::ASK_RETYPE, 'taro')
            ->expectsOutput('taro を消しました。')
            ->assertSuccessful();

        $this->assertNull(User::query()->find($user->id));
        $this->assertSame(0, InvitationCode::query()->count());
    }

    public function test_the_retyped_login_id_is_compared_in_lower_case_without_surrounding_spaces(): void
    {
        $user = $this->makeUser();

        $this->deleteCommand('taro')
            ->expectsQuestion(self::ASK_RETYPE, ' Taro ')
            ->expectsOutput('taro を消しました。')
            ->assertSuccessful();

        $this->assertNull(User::query()->find($user->id));
    }

    public function test_the_output_has_no_password_or_recovery_code_hash(): void
    {
        $user = User::factory()->withRecoveryCode('abcd1234efgh5678')->create(['login_id' => 'taro']);

        $this->deleteCommand('taro')
            ->doesntExpectOutputToContain((string) $user->password)
            ->doesntExpectOutputToContain((string) $user->recovery_code_hash)
            ->expectsQuestion(self::ASK_RETYPE, 'taro')
            ->assertSuccessful();
    }

    // 一覧の12
    public function test_the_output_never_shows_the_display_name_or_its_control_characters(): void
    {
        // 端末の画面を消して、偽の表示を出そうとする名前
        $user = User::factory()->create([
            'login_id' => 'taro',
            'name' => "\e[2J\e[H消す利用者：\n  ログインID：someone-else",
        ]);

        $this->deleteCommand('taro')
            ->doesntExpectOutputToContain("\e")
            ->doesntExpectOutputToContain('someone-else')
            ->doesntExpectOutputToContain('表示の名前')
            ->expectsOutput('  ログインID：taro')
            ->expectsQuestion(self::ASK_RETYPE, 'taro')
            ->expectsOutput('taro を消しました。')
            ->assertSuccessful();

        $this->assertNull(User::query()->find($user->id));
    }

    // 一覧の2
    public function test_a_different_retyped_login_id_deletes_nothing(): void
    {
        $user = $this->makeUser();
        $this->makeUser('jiro');

        $this->deleteCommand('taro')
            ->expectsQuestion(self::ASK_RETYPE, 'jiro')
            ->expectsOutput('ログインIDが一致しません。')
            ->expectsOutput('何も消していません。')
            ->doesntExpectOutput('taro を消しました。')
            ->assertFailed();

        $this->assertNotNull(User::query()->find($user->id));
        $this->assertSame(2, User::query()->count());
    }

    public function test_an_empty_retyped_answer_deletes_nothing(): void
    {
        $user = $this->makeUser();

        $this->deleteCommand('taro')
            ->expectsQuestion(self::ASK_RETYPE, '')
            ->expectsOutput('ログインIDが一致しません。')
            ->assertFailed();

        $this->assertNotNull(User::query()->find($user->id));
    }

    // 一覧の3
    public function test_without_an_interactive_terminal_it_asks_nothing_and_deletes_nothing(): void
    {
        $this->terminal(false);
        $user = $this->makeUser();

        // expectsQuestion を付けないので、尋ねれば落ちる
        $this->deleteCommand('taro')
            ->expectsOutput('端末が割り当てられていません。ssh に -t を付けて動かしてください。')
            ->expectsOutput('何も消していません。')
            ->doesntExpectOutput('消す利用者：')
            ->assertFailed();

        $this->assertNotNull(User::query()->find($user->id));
    }

    // 一覧の4
    public function test_an_unknown_login_id_is_an_error_and_nothing_changes(): void
    {
        $this->makeUser();

        $this->deleteCommand('nobody')
            ->expectsOutput('そのログインIDの利用者はいません。')
            ->expectsOutput('何も消していません。')
            ->assertFailed();

        $this->assertSame(1, User::query()->count());
    }

    // 一覧の5
    public function test_an_admin_is_refused_before_asking_and_nothing_changes(): void
    {
        $admin = User::factory()->admin()->create(['login_id' => 'boss']);

        $this->deleteCommand('boss')
            ->expectsOutput('管理者は消せません。')
            ->expectsOutput('何も消していません。')
            ->doesntExpectOutput('消す利用者：')
            ->assertFailed();

        $this->assertNotNull(User::query()->find($admin->id));
    }

    public function test_a_user_made_admin_during_the_question_is_not_deleted(): void
    {
        $user = $this->makeUser();

        // コマンドが利用者を読んだすぐ後に、別の所で管理者にされた（コマンドの持つモデルは管理者でないまま）
        $first = true;
        User::retrieved(function (User $retrieved) use (&$first): void {
            if ($first) {
                $first = false;
                DB::table('users')->where('id', $retrieved->id)->update(['is_admin' => true]);
            }
        });

        $this->deleteCommand('taro')
            ->expectsOutput('消す利用者：')
            ->expectsQuestion(self::ASK_RETYPE, 'taro')
            ->expectsOutput('管理者は消せません。')
            ->expectsOutput('何も消していません。')
            ->doesntExpectOutput('taro を消しました。')
            ->assertFailed();
        Event::forget('eloquent.retrieved: '.User::class);

        $this->assertNotNull(User::query()->find($user->id));
    }

    // 一覧の11
    public function test_a_guest_is_deleted_by_the_same_command(): void
    {
        $guest = User::factory()->guest()->create(['login_id' => 'guest-1']);

        $this->deleteCommand('guest-1')
            ->expectsQuestion(self::ASK_RETYPE, 'guest-1')
            ->expectsOutput('guest-1 を消しました。')
            ->assertSuccessful();

        $this->assertNull(User::query()->find($guest->id));
    }
}
