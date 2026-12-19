<?php

namespace App\Console\Commands;

use App\Models\User;
use App\Support\AdminCannotBeDeleted;
use App\Support\Terminal;
use App\Support\UserDeletion;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Illuminate\Support\Str;

/**
 * 利用者を1人消す（取り消せない）。画面からは消さず、サーバーの上でコマンドを動かせる人（SSH で入れる人）だけが使う。
 * 消す相手を取り違えないように、相手のログインID と登録日を見せ、ログインID をもう一度打たせる（表示の名前は見せない）。
 * 確かめを飛ばす形（--force など）は作らない。消す中身は App\Support\UserDeletion
 */
#[Signature('admin:delete-user {login_id : 消す利用者のログインID}')]
#[Description('利用者を1人消す（取り消せない。管理者は消せない）')]
class DeleteUser extends Command
{
    public function handle(Terminal $terminal): int
    {
        // 入力が端末でないときは、何も尋ねずに終える（ssh に -t を付けないと、打ち直しを尋ねられない。admin:reset と同じ）
        if (! $terminal->inputIsInteractive()) {
            $this->error('端末が割り当てられていません。ssh に -t を付けて動かしてください。');
            $this->error('何も消していません。');

            return self::FAILURE;
        }

        // 画面と同じく、小文字にそろえてから探す
        $loginId = Str::lower($this->stringArgument('login_id'));
        $user = User::query()->where('login_id', $loginId)->first();

        if ($user === null) {
            $this->error('そのログインIDの利用者はいません。');
            $this->error('何も消していません。');

            return self::FAILURE;
        }

        if ($user->is_admin) {
            $this->error('管理者は消せません。');
            $this->error('何も消していません。');

            return self::FAILURE;
        }

        // 見せるのは、取り違えに気づくための2つだけ。どちらも利用者が自由に決められない値にする
        // （ログインID は登録の規則で半角の英小文字・数字・_・- だけ、登録日はシステムが入れる）。
        // 表示の名前は出さない：文字の種類を限らないので、端末の制御の並びを入れて、この表示を偽れるため
        // （名前は管理者の画面で、打つ前に見られる）。パスワードや回復コードのハッシュも出さない。登録日は UTC の日付
        $this->line('消す利用者：');
        $this->line("  ログインID：{$user->login_id}");
        $this->line('  登録日：'.($user->created_at?->toDateString() ?? '不明'));

        $typed = Str::lower(trim($this->stringAnswer($this->ask('消すなら、ログインIDをもう一度打ってください'))));

        if ($typed !== $user->login_id) {
            $this->error('ログインIDが一致しません。');
            $this->error('何も消していません。');

            return self::FAILURE;
        }

        try {
            UserDeletion::delete($user);
        } catch (AdminCannotBeDeleted) {
            // 上で断っているので、ここに来るのは、確かめの1問の間に管理者にされたときだけ
            $this->error('管理者は消せません。');
            $this->error('何も消していません。');

            return self::FAILURE;
        }

        $this->info("{$loginId} を消しました。");

        return self::SUCCESS;
    }

    private function stringArgument(string $name): string
    {
        $value = $this->argument($name);

        return is_string($value) ? $value : '';
    }

    private function stringAnswer(mixed $answer): string
    {
        return is_string($answer) ? $answer : '';
    }
}
