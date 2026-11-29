import { Link, useForm, usePage } from '@inertiajs/react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { copyText } from '@/lib/clipboard';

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
};

type AdminProps = {
    invitationCodes: InvitationCodeRow[];
    users: UserRow[];
};

/**
 * 管理者の画面。招待コードを作る・写すことと、利用者の一覧（ゲストを除く）を1つの画面にする
 */
export default function Admin({ invitationCodes, users }: AdminProps) {
    const { flash } = usePage();
    const status = typeof flash.status === 'string' ? flash.status : null;
    const { post, processing } = useForm({});

    return (
        <main className="mx-auto flex min-h-screen max-w-3xl flex-col gap-8 px-4 py-8">
            <header className="flex items-center justify-between">
                <h1 className="text-2xl font-semibold">管理者の画面</h1>
                <Link href="/dashboard" className="text-sm underline">
                    ログインの後の画面へ戻る
                </Link>
            </header>

            <section className="flex flex-col gap-4">
                <h2 className="text-lg font-semibold">まだ使われていない招待コード</h2>
                <div>
                    <Button
                        type="button"
                        disabled={processing}
                        onClick={() => post('/admin/invitation-codes')}
                    >
                        招待コードを作る
                    </Button>
                </div>
                {status !== null && <p className="text-sm text-green-700">{status}</p>}
                {invitationCodes.length === 0 ? (
                    <p className="text-sm">まだ使われていない招待コードはありません。</p>
                ) : (
                    <ul className="flex flex-col gap-2">
                        {invitationCodes.map((row) => (
                            <InvitationCodeItem key={row.code} row={row} />
                        ))}
                    </ul>
                )}
            </section>

            <section className="flex flex-col gap-4">
                <h2 className="text-lg font-semibold">利用者</h2>
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead>
                            <tr>
                                <th className="px-2 py-1">ログインID</th>
                                <th className="px-2 py-1">表示の名前</th>
                                <th className="px-2 py-1">管理者</th>
                                <th className="px-2 py-1">回復コード</th>
                                <th className="px-2 py-1">使った招待コード</th>
                                <th className="px-2 py-1">登録日</th>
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
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </section>
        </main>
    );
}

function InvitationCodeItem({ row }: { row: InvitationCodeRow }) {
    const [copied, setCopied] = useState<boolean | null>(null);

    const copy = async () => {
        setCopied(await copyText(row.code));
    };

    return (
        <li className="flex flex-wrap items-center gap-3">
            <span className="font-mono">{row.code}</span>
            <span className="text-sm">{row.createdAt ?? ''}</span>
            <Button type="button" variant="outline" onClick={() => void copy()}>
                写す
            </Button>
            {copied === true && <span className="text-sm">写しました。</span>}
            {copied === false && (
                <span className="text-sm text-red-600">写せませんでした。手で控えてください。</span>
            )}
        </li>
    );
}
