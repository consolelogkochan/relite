<?php

namespace App\Support;

use App\Models\InvitationCode;
use App\Models\User;
use Illuminate\Support\Facades\DB;

/**
 * 利用者を1人消す。消す処理はここだけに置く（今はコマンド admin:delete-user から呼ぶ。
 * 後で、画面・管理者の画面・期限の来たゲストの片づけからも、ここを呼ぶ）。
 *
 * 1つのトランザクションで、次を消す。途中で失敗したら、何も消えない
 * - その人のセッションの行（UserSessions::endAll()。セッションをデータベースに置いているとき）
 * - その人が使った招待コードの行（残してもどの画面にも出ず、使い道が無い。行を消しても、
 *   登録の確かめは「存在し、まだ使われていない」コードだけを通すので、同じコードで登録し直すことはできない）
 * - users の行
 *
 * 消さないもの：失敗の数えのキャッシュ（ログインID と IP のキーだけを持ち、最初の失敗から15分で消える）。
 * invitation_codes.user_id の nullOnDelete は、ここを通らずに users の行が消されたときの備えとして残る。
 *
 * 管理者は消さない。断るのは呼ぶ側ではなくここで行う（後で画面から呼んでも、この決まりが抜けないため）。
 *
 * 後のカードの決まり：users を指す列や表を足したら、こことテスト（tests/Feature/UserDeletionTest.php）に、
 * その列の扱い（一緒に消す・空に戻す・残す）を足す。本人だけのものは一緒に消すのを既定にする。
 * ほかの人と共有するもの・ほかの人のデータに入り込むもの（共有したボード、ほかの人のボードへのコメントや添付、
 * 割り当てなど）は、その表を作るカードで決める
 */
final class UserDeletion
{
    /**
     * 既に消えている利用者なら、何もしない
     *
     * @throws AdminCannotBeDeleted 管理者のとき（何も消さない）
     */
    public static function delete(User $user): void
    {
        DB::transaction(function () use ($user): void {
            // 管理者かは、渡されたモデルではなく、鍵を掛けて読み直した行で見る（確かめの1問の間に、
            // 管理者にされていたときも消さないため）。管理者なら、何も消さずにトランザクションを抜ける
            $current = User::query()->whereKey($user->getKey())->lockForUpdate()->first();

            if ($current === null) {
                return;
            }

            if ($current->is_admin) {
                throw new AdminCannotBeDeleted;
            }

            // セッションの行を消す。endAll() は remember_token も作り直すが、保存はしない。
            // このすぐ後で users の行ごと消すので、作り直した値は使われない（「ログインしたまま」のクッキーは、
            // 指す行が無くなるので、どのみち使えなくなる）
            UserSessions::endAll($current);

            InvitationCode::query()->where('user_id', $current->getKey())->delete();

            $current->delete();
        });
    }
}
