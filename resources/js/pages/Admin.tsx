import { useForm, usePage } from '@inertiajs/react';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { CopyButton } from '@/components/copy-button';
import { Section } from '@/components/section';
import { Button } from '@/components/ui/button';
import { useVisitInProgress } from '@/lib/use-visit-in-progress';

type InvitationCodeRow = {
    code: string;
    createdAt: string | null;
};

type UserRow = {
    loginId: string;
    name: string;
    isAdmin: boolean;
    hasRecoveryCode: boolean;
    invitationCode: string | null;
    createdAt: string | null;
    /** 仮のパスワードを発行し、本人がまだ変えていないときの発行の日時（ISO 8601）。そうでなければ null */
    temporaryPasswordIssuedAt: string | null;
};

type AdminProps = {
    invitationCodes: InvitationCodeRow[];
    users: UserRow[];
};

/** 発行の直後に1回だけ届く仮のパスワード（flash の temporaryPassword） */
type IssuedTemporaryPassword = {
    loginId: string;
    value: string;
};

function issuedTemporaryPassword(value: unknown): IssuedTemporaryPassword | null {
    if (typeof value !== 'object' || value === null) {
        return null;
    }

    const { loginId, value: password } = value as Record<string, unknown>;

    return typeof loginId === 'string' && typeof password === 'string'
        ? { loginId, value: password }
        : null;
}

/** 発行の日時を、ブラウザの時間帯で「2026-12-08 14:30」の形にする */
function formatIssuedAt(iso: string): string {
    const date = new Date(iso);
    const pad = (n: number) => String(n).padStart(2, '0');

    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/**
 * 管理者の画面。招待コードを作る・写すことと、利用者の一覧（ゲストを除く）と、仮のパスワードの発行を1つの画面にする
 */
export default function Admin({ invitationCodes, users }: AdminProps) {
    const { flash } = usePage();
    const status = typeof flash.status === 'string' ? flash.status : null;
    const issued = issuedTemporaryPassword(flash.temporaryPassword);
    const invitationForm = useForm({});
    const temporaryPasswordForm = useForm({});
    // この画面で送るのは1つずつ。どれかを送っている間は、ほかの送るボタンも止め、送る関数も何もしない
    // （新しい送信は前の送信を打ち切り、前の知らせが欠けるため）
    const visitInProgress = useVisitInProgress();

    const createInvitationCode = () => {
        if (visitInProgress) {
            return;
        }
        invitationForm.post('/admin/invitation-codes');
    };

    // 確かめの窓で「発行する」を選んだときに、その利用者の発行を送る
    const issueTemporaryPassword = (loginId: string) => {
        if (visitInProgress) {
            return;
        }
        temporaryPasswordForm.post(
            `/admin/users/${encodeURIComponent(loginId)}/temporary-password`,
            { preserveScroll: true },
        );
    };

    return (
        <>
            {/* ダッシュボードへ戻る入口は、外枠のヘッダーの「ReLite」 */}
            <h1 className="text-page-title font-bold">管理者の画面</h1>

            {/* 「招待コードを作る」は区画全体に掛かる操作なので、頭の行で見出しの右に置く（見出しの下はすぐ一覧） */}
            <Section
                title="まだ使われていない招待コード"
                action={
                    <Button type="button" disabled={visitInProgress} onClick={createInvitationCode}>
                        招待コードを作る
                    </Button>
                }
            >
                {status !== null && <p className="text-sm text-success">{status}</p>}
                {invitationCodes.length === 0 ? (
                    <p className="text-sm">まだ使われていない招待コードはありません。</p>
                ) : (
                    <ul className="flex flex-col gap-2">
                        {invitationCodes.map((row) => (
                            <li key={row.code} className="flex flex-wrap items-center gap-3">
                                <span className="font-mono">{row.code}</span>
                                <span className="text-sm">{row.createdAt ?? ''}</span>
                                <CopyButton text={row.code} />
                            </li>
                        ))}
                    </ul>
                )}
            </Section>

            <Section title="利用者">
                {issued !== null && (
                    <div className="flex flex-col gap-2 rounded-lg border p-3">
                        <p className="text-sm">{issued.loginId} さんの仮のパスワード</p>
                        <p className="font-mono text-lg" aria-label="仮のパスワード">
                            {issued.value}
                        </p>
                        <div>
                            <CopyButton text={issued.value} />
                        </div>
                        <p className="text-sm font-medium text-destructive">
                            この値は二度と表示されません。前から本人と結びついている連絡の道で、その場で本人に渡し、すぐに変えてもらってください。
                        </p>
                    </div>
                )}
                <div className="overflow-x-auto">
                    {/* 見出しとセルは折り返さない（表の側で1つ指定し、セルに受け継がせる）。
                        狭いときは表が自分の幅を保ち、上の入れ物の中で横に動く */}
                    <table className="w-full text-left text-sm whitespace-nowrap">
                        <thead>
                            {/* 見出しの行だけ薄い地（項目と値を分ける） */}
                            <tr className="bg-muted">
                                <th className="px-2 py-1">ログインID</th>
                                <th className="px-2 py-1">表示の名前</th>
                                <th className="px-2 py-1">管理者</th>
                                <th className="px-2 py-1">回復コード</th>
                                <th className="px-2 py-1">使った招待コード</th>
                                <th className="px-2 py-1">登録日</th>
                                <th className="px-2 py-1">パスワード</th>
                            </tr>
                        </thead>
                        <tbody>
                            {users.map((user) => (
                                <tr key={user.loginId} className="border-t">
                                    <td className="px-2 py-1 font-mono">{user.loginId}</td>
                                    <td className="px-2 py-1">{user.name}</td>
                                    <td className="px-2 py-1">{user.isAdmin ? '管理者' : ''}</td>
                                    <td className="px-2 py-1">
                                        {user.hasRecoveryCode ? '有' : '無'}
                                    </td>
                                    <td className="px-2 py-1 font-mono">
                                        {user.invitationCode ?? '-'}
                                    </td>
                                    <td className="px-2 py-1">{user.createdAt ?? '-'}</td>
                                    <td className="px-2 py-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span>
                                                {user.temporaryPasswordIssuedAt !== null
                                                    ? `変更待ち（${formatIssuedAt(user.temporaryPasswordIssuedAt)}）`
                                                    : '-'}
                                            </span>
                                            {!user.isAdmin && (
                                                <ConfirmDialog
                                                    title={`${user.loginId} さんに仮のパスワードを出しますか？`}
                                                    description={`今のパスワードと回復コードは使えなくなり、${user.loginId} さんの全部の端末のログインが切れます。`}
                                                    confirmLabel="発行する"
                                                    onConfirm={() =>
                                                        issueTemporaryPassword(user.loginId)
                                                    }
                                                    triggerLabel="仮のパスワードを出す"
                                                    triggerProps={{
                                                        variant: 'outline',
                                                        disabled: visitInProgress,
                                                    }}
                                                />
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </Section>
        </>
    );
}
