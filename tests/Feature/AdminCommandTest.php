<?php

namespace Tests\Feature;

use App\Console\Commands\ResetAdminPassword;
use App\Models\InvitationCode;
use App\Models\User;
use App\Support\RecoveryCode;
use App\Support\Terminal;
use Illuminate\Console\Command;
use Illuminate\Console\OutputStyle;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Testing\PendingCommand;
use Mockery;
use Mockery\MockInterface;
use Symfony\Component\Console\Input\ArrayInput;
use Symfony\Component\Console\Output\BufferedOutput;
use Symfony\Component\Console\Question\Question;
use Tests\TestCase;

class AdminCommandTest extends TestCase
{
    use RefreshDatabase;

    /** テストのための回復コード（区切りの無い形） */
    private const CODE = 'abcd1234efgh5678';

    private const ASK_PASSWORD = '新しいパスワード';

    private const ASK_CONFIRMATION = '新しいパスワード（確認）';

    protected function setUp(): void
    {
        parent::setUp();

        // テストを動かす入力は端末ではないので、ふだんは端末があることにする（admin:reset が尋ねる前に止まらないように）
        $this->terminal(true);
    }

    /** admin:reset が受け取る「入力が端末か」の答えを差し替える */
    private function terminal(bool $interactive): Terminal
    {
        $terminal = new class($interactive) extends Terminal
        {
            public function __construct(private bool $interactive) {}

            public function inputIsInteractive(): bool
            {
                return $this->interactive;
            }
        };
        $this->app->instance(Terminal::class, $terminal);

        return $terminal;
    }

    private function makeAdmin(string $loginId = 'boss'): User
    {
        return User::factory()->admin()->withRecoveryCode(self::CODE)
            ->create(['login_id' => $loginId, 'password' => 'old-password']);
    }

    /**
     * artisan() の戻りの型は PendingCommand|int なので、PendingCommand に絞る（Larastan のため）
     *
     * @param  array<string, string>  $parameters
     */
    private function command(string $name, array $parameters = []): PendingCommand
    {
        $command = $this->artisan($name, $parameters);
        $this->assertInstanceOf(PendingCommand::class, $command);

        return $command;
    }

    // 一覧の1
    public function test_invitation_code_command_makes_one_unused_code_that_can_register(): void
    {
        $this->command('admin:invitation-code')
            ->expectsOutput('招待コードを作りました。')
            ->assertSuccessful();

        $this->assertSame(1, InvitationCode::query()->count());
        $invitation = InvitationCode::query()->sole();
        $this->assertNull($invitation->used_at);
        $this->assertMatchesRegularExpression('/\A[a-z0-9]{12}\z/', $invitation->code);

        $this->post('/register', [
            'invitation_code' => $invitation->code,
            'login_id' => 'hanako',
            'name' => '花子',
            'password' => 'correct-horse',
            'password_confirmation' => 'correct-horse',
        ])->assertRedirect('/recovery-code');
        $this->assertTrue($invitation->fresh()?->isUsed());
    }

    public function test_invitation_code_command_prints_the_code_it_made(): void
    {
        $this->withoutMockingConsoleOutput()->artisan('admin:invitation-code');

        $this->assertStringContainsString(InvitationCode::query()->sole()->code, Artisan::output());
    }

    // 一覧の2
    public function test_grant_makes_a_registered_user_an_admin(): void
    {
        $user = User::factory()->create(['login_id' => 'taro']);

        $this->command('admin:grant', ['login_id' => 'TARO'])->assertSuccessful();

        $this->assertTrue($user->fresh()?->is_admin);
    }

    public function test_grant_on_an_admin_changes_nothing_and_says_so(): void
    {
        $this->makeAdmin();

        $this->command('admin:grant', ['login_id' => 'boss'])
            ->expectsOutput('この利用者は、もう管理者です。何も変えていません。')
            ->assertSuccessful();
    }

    // 一覧の3
    public function test_grant_fails_for_an_unknown_login_id_or_a_guest_and_changes_nothing(): void
    {
        $guest = User::factory()->guest()->create(['login_id' => 'guest1']);

        $this->command('admin:grant', ['login_id' => 'nobody'])->assertFailed();
        $this->command('admin:grant', ['login_id' => 'guest1'])->assertFailed();

        $this->assertFalse($guest->fresh()?->is_admin);
        $this->assertSame(0, User::query()->where('is_admin', true)->count());
    }

    // 一覧の4
    public function test_reset_fails_for_a_non_admin_or_an_unknown_login_id_and_changes_nothing(): void
    {
        $user = User::factory()->withRecoveryCode(self::CODE)->create(['login_id' => 'taro', 'password' => 'old-password']);
        $before = $user->only(['password', 'recovery_code_hash', 'remember_token']);

        // パスワードを尋ねる前に終える（尋ねれば expectsQuestion が無いので落ちる）
        $this->command('admin:reset', ['login_id' => 'taro'])->assertFailed();
        $this->command('admin:reset', ['login_id' => 'nobody'])->assertFailed();

        $this->assertSame($before, $user->fresh()?->only(['password', 'recovery_code_hash', 'remember_token']));
    }

    // 一覧の8（本番の ssh で -t を付けずに動かしたとき）
    public function test_reset_stops_before_asking_when_the_input_is_not_a_terminal_and_changes_nothing(): void
    {
        config(['session.driver' => 'database']);
        $this->app->make('session')->forgetDrivers();
        $admin = $this->makeAdmin();
        $admin->setRememberToken('remember-token-before');
        $admin->save();
        DB::table('sessions')->insert([
            ['id' => 'admin-device', 'user_id' => $admin->id, 'payload' => '', 'last_activity' => time()],
        ]);
        $before = $admin->fresh()?->only(['password', 'recovery_code_hash', 'remember_token']);
        $this->terminal(false);

        // 尋ねれば expectsQuestion が無いので落ちる
        $this->command('admin:reset', ['login_id' => 'boss'])
            ->expectsOutput('端末が割り当てられていません。ssh に -t を付けて動かしてください。')
            ->expectsOutput('何も変えていません。')
            ->doesntExpectOutputToContain('新しい回復コード')
            ->assertFailed();

        $this->assertSame($before, $admin->fresh()?->only(['password', 'recovery_code_hash', 'remember_token']));
        $this->assertTrue(DB::table('sessions')->where('id', 'admin-device')->exists());
    }

    // 一覧の5
    public function test_reset_changes_nothing_when_the_password_breaks_the_rules_or_the_two_differ(): void
    {
        $admin = $this->makeAdmin();
        $before = $admin->only(['password', 'recovery_code_hash', 'remember_token']);

        $this->command('admin:reset', ['login_id' => 'boss'])
            ->expectsQuestion(self::ASK_PASSWORD, 'short')
            ->expectsQuestion(self::ASK_CONFIRMATION, 'short')
            ->expectsOutput('パスワードは8文字以上で入れてください。')
            ->assertFailed();

        $this->command('admin:reset', ['login_id' => 'boss'])
            ->expectsQuestion(self::ASK_PASSWORD, 'new-password')
            ->expectsQuestion(self::ASK_CONFIRMATION, 'other-password')
            ->expectsOutput('パスワードが確認の欄と一致しません。')
            ->assertFailed();

        $this->assertSame($before, $admin->fresh()?->only(['password', 'recovery_code_hash', 'remember_token']));
    }

    // 一覧の6
    public function test_reset_sets_the_new_password_and_a_new_recovery_code_and_signs_out_other_devices(): void
    {
        config(['session.driver' => 'database']);
        $this->app->make('session')->forgetDrivers();
        $admin = $this->makeAdmin();
        $admin->setRememberToken('remember-token-before');
        $admin->save();
        DB::table('sessions')->insert([
            ['id' => 'admin-device', 'user_id' => $admin->id, 'payload' => '', 'last_activity' => time()],
            ['id' => 'someone-else', 'user_id' => User::factory()->create()->id, 'payload' => '', 'last_activity' => time()],
        ]);

        $this->command('admin:reset', ['login_id' => 'BOSS'])
            ->expectsQuestion(self::ASK_PASSWORD, 'new-password')
            ->expectsQuestion(self::ASK_CONFIRMATION, 'new-password')
            ->expectsOutput('パスワードを再設定し、ほかの端末のログインを切りました。')
            ->expectsOutputToContain('新しい回復コード')
            ->assertSuccessful();

        $admin->refresh();
        $this->assertTrue(Hash::check('new-password', $admin->password));
        $this->assertFalse(Hash::check('old-password', $admin->password));
        $this->assertFalse(Hash::check(self::CODE, (string) $admin->recovery_code_hash));
        $this->assertFalse(DB::table('sessions')->where('id', 'admin-device')->exists());
        $this->assertTrue(DB::table('sessions')->where('id', 'someone-else')->exists());
        $this->assertNotSame('remember-token-before', $admin->getRememberToken());

        // 古い回復コードは使えない
        $this->post('/password/reset', [
            'login_id' => 'boss',
            'recovery_code' => self::CODE,
            'password' => 'other-password',
            'password_confirmation' => 'other-password',
        ])->assertSessionHasErrors('login_id');

        // 新しいパスワードでログインでき、古いパスワードでは入れない
        $this->post('/login', ['login_id' => 'boss', 'password' => 'old-password'])->assertSessionHasErrors('login_id');
        $this->assertGuest();
        $this->post('/login', ['login_id' => 'boss', 'password' => 'new-password'])->assertRedirect('/dashboard');
        $this->assertAuthenticatedAs($admin);
    }

    public function test_reset_prints_the_new_recovery_code_once_in_the_separated_form(): void
    {
        $admin = $this->makeAdmin();

        // 出た文字を後から読むため、PendingCommand（出力を写さない）を使わずに、入力の答えだけを差し替えて動かす
        $input = new ArrayInput(['login_id' => 'boss'], (new ResetAdminPassword)->getDefinition());
        $buffer = new BufferedOutput;
        /** @var OutputStyle&MockInterface $output */
        $output = Mockery::mock(OutputStyle::class, [$input, $buffer])->makePartial();
        $output->shouldReceive('askQuestion')
            ->twice()
            ->withArgs(fn (Question $question): bool => $question->isHidden())
            ->andReturn('new-password');

        $command = new ResetAdminPassword;
        $command->setLaravel($this->app);
        $command->setInput($input);
        $command->setOutput($output);

        $this->assertSame(Command::SUCCESS, $command->handle($this->terminal(true)));

        preg_match_all('/^[a-z0-9]{4}-[a-z0-9]{4}-[a-z0-9]{4}-[a-z0-9]{4}$/m', $buffer->fetch(), $matches);
        $this->assertCount(1, $matches[0]);
        $this->assertTrue(Hash::check(RecoveryCode::normalize($matches[0][0]), (string) $admin->fresh()?->recovery_code_hash));
    }
}
