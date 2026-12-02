<?php

namespace App\Console\Commands;

use App\Models\User;
use App\Support\RecoveryCode;
use App\Support\Terminal;
use App\Support\UserSessions;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password;

/**
 * 締め出された管理者のパスワードを、サーバーの上で直す。管理者だけを対象にする
 * （管理者でない人の救済は、管理者が画面から行う）。許す根拠は admin:grant と同じ
 */
#[Signature('admin:reset {login_id : パスワードを直す管理者のログインID}')]
#[Description('管理者のパスワードを再設定し、新しい回復コードを出す')]
class ResetAdminPassword extends Command
{
    public function handle(Terminal $terminal): int
    {
        $loginId = Str::lower($this->stringArgument('login_id'));
        $user = User::query()->where('login_id', $loginId)->first();

        // 居ないときと管理者でないときは、パスワードを尋ねる前に終える
        if ($user === null || ! $user->is_admin) {
            $this->error('そのログインIDの管理者はいません。');

            return self::FAILURE;
        }

        // 入力が端末でないときは、パスワードを尋ねる前に終える。本番で ssh に -t を付けずに動かすと、
        // 下の secret() は誤りで止まらず、打ったパスワードを隠さずに尋ねた（2026-12-02 の実測。-t 付きでは隠れた）
        if (! $terminal->inputIsInteractive()) {
            $this->error('端末が割り当てられていません。ssh に -t を付けて動かしてください。');
            $this->error('何も変えていません。');

            return self::FAILURE;
        }

        // 端末に映さない入力。第2引数の false は、隠せないと分かったときに映したまま尋ねず誤りで止めるためのもの。
        // ただし端末が無いときはこれで止まらなかったので、上で端末かを確かめている
        $password = $this->secretString('新しいパスワード');
        $confirmation = $this->secretString('新しいパスワード（確認）');

        // 画面の登録と再設定と同じ規則で確かめる
        $validator = Validator::make(
            ['password' => $password, 'password_confirmation' => $confirmation],
            ['password' => ['required', 'confirmed', Password::defaults()]],
        );

        if ($validator->fails()) {
            foreach ($validator->errors()->all() as $message) {
                $this->error($message);
            }
            $this->error('何も変えていません。');

            return self::FAILURE;
        }

        // そのままの値はこの変数の中にあるだけで、保存するのはハッシュだけ（トランザクションの中）
        $recoveryCode = RecoveryCode::generate();

        DB::transaction(function () use ($user, $password, $recoveryCode): void {
            $user->password = $password;
            $user->recovery_code_hash = RecoveryCode::hash($recoveryCode);
            // ほかの端末のログインを切る（App\Support\UserSessions。remember_token の作り直しは、下の save() で保存する）
            UserSessions::endAll($user);
            $user->save();
        });

        $this->info('パスワードを再設定し、ほかの端末のログインを切りました。');
        $this->line('新しい回復コード（ここで1回だけ出します。控えてください）：');
        $this->line(RecoveryCode::format($recoveryCode));

        return self::SUCCESS;
    }

    private function stringArgument(string $name): string
    {
        $value = $this->argument($name);

        return is_string($value) ? $value : '';
    }

    private function secretString(string $question): string
    {
        $value = $this->secret($question, false);

        return is_string($value) ? $value : '';
    }
}
