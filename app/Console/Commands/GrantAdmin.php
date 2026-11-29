<?php

namespace App\Console\Commands;

use App\Models\User;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Illuminate\Support\Str;

/**
 * 登録済みの利用者を管理者にする。画面の関所を通らない道なので、既にいる利用者に印を付けるだけにする。
 * 許す根拠は、サーバーの上でコマンドを動かせる人（SSH で入れる人）だけが使えること
 */
#[Signature('admin:grant {login_id : 管理者にする利用者のログインID}')]
#[Description('登録済みの利用者を管理者にする')]
class GrantAdmin extends Command
{
    public function handle(): int
    {
        // 画面と同じく、小文字にそろえてから探す
        $loginId = Str::lower($this->stringArgument('login_id'));
        $user = User::query()->where('login_id', $loginId)->first();

        if ($user === null) {
            $this->error('そのログインIDの利用者はいません。');

            return self::FAILURE;
        }

        if ($user->isGuest()) {
            $this->error('ゲストは管理者にできません。');

            return self::FAILURE;
        }

        if ($user->is_admin) {
            $this->info('この利用者は、もう管理者です。何も変えていません。');

            return self::SUCCESS;
        }

        // is_admin はまとめて書き込める列（Fillable）に入れていないので、ここでだけ書く
        $user->is_admin = true;
        $user->save();

        $this->info("{$loginId} を管理者にしました。");

        return self::SUCCESS;
    }

    private function stringArgument(string $name): string
    {
        $value = $this->argument($name);

        return is_string($value) ? $value : '';
    }
}
