<?php

namespace App\Console\Commands;

use App\Models\InvitationCode;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;

/**
 * 招待コードを1つ作り、値を端末に出す。本番の最初の管理者は、これで作った招待コードで
 * ブラウザから登録し、admin:grant で管理者にする（画面の登録の決まりを通る道を1つに保つ）
 */
#[Signature('admin:invitation-code')]
#[Description('招待コードを1つ作り、値を出す')]
class CreateInvitationCode extends Command
{
    public function handle(): int
    {
        $code = InvitationCode::query()->create(['code' => InvitationCode::newUniqueCode()])->code;

        $this->info('招待コードを作りました。');
        $this->line($code);

        return self::SUCCESS;
    }
}
