import { useForm, usePage } from '@inertiajs/react';
import type { FormEvent } from 'react';

import { Avatar } from '@/components/avatar';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { CopyButton } from '@/components/copy-button';
import { Field } from '@/components/field';
import { PasswordChangeForm } from '@/components/password-change-form';
import { StatusMessage, useStatusMessage } from '@/components/status-message';
import { Button } from '@/components/ui/button';
import { submitOnEnter } from '@/lib/ime';
import type { SharedProps } from '@/types';

type ProfileProps = {
    loginId: string;
    shareId: string;
    /** パスワードを変える部品に、今のパスワードの欄を出すか（サーバーが印で決める。ここではふつう true） */
    requiresCurrentPassword: boolean;
};

/**
 * プロフィールの画面。ログインID を見る、表示の名前を変える、共有ID を見る・写す・作り直す、パスワードを変える。
 * 今のパスワードで確かめ直すのは、パスワードの変更だけ
 */
export default function Profile({ loginId, shareId, requiresCurrentPassword }: ProfileProps) {
    const { auth } = usePage<SharedProps>().props;
    const name = auth.user?.name ?? '';
    // 終わったことの知らせは、送った要求ごとの flash（onFlash）で受け、届くたびに出し直す
    const { message, show } = useStatusMessage();

    const nameForm = useForm({ name });
    const shareIdForm = useForm({});

    const submitName = () => {
        nameForm.put('/profile/name', {
            preserveScroll: true,
            onFlash: (flash) => show(flash.status),
        });
    };

    const onSubmitName = (event: FormEvent) => {
        event.preventDefault();
        submitName();
    };

    // 確かめの窓で「作り直す」を選んだときに送る
    const regenerateShareId = () => {
        shareIdForm.post('/profile/share-id', {
            preserveScroll: true,
            onFlash: (flash) => show(flash.status),
        });
    };

    return (
        // 中身（見出し・知らせ・4つの区画）を幅 620px の1つの列にまとめ、外枠の中で中央に置く
        <div className="mx-auto flex w-full max-w-profile flex-col gap-5">
            {/* ダッシュボードへ戻る入口は、外枠のヘッダーの「ReLite」 */}
            <div className="flex items-center gap-4">
                {/* 今のアバター（表示だけ。変える操作はまだ作っていない） */}
                <Avatar name={name} size="lg" />
                <h1 className="text-page-title font-bold">プロフィール</h1>
            </div>

            <StatusMessage message={message} />

            <section className="flex flex-col gap-4 rounded-section border bg-card p-6 shadow-section">
                <h2 className="text-section-title font-semibold">ログインID</h2>
                <p className="font-mono" aria-label="ログインID">
                    {loginId}
                </p>
            </section>

            <section className="flex flex-col gap-4 rounded-section border bg-card p-6 shadow-section">
                <h2 className="text-section-title font-semibold">表示の名前</h2>
                <form
                    onSubmit={onSubmitName}
                    onKeyDown={(event) => submitOnEnter(event, submitName)}
                    className="flex flex-col gap-4"
                >
                    <Field
                        id="name"
                        label="表示の名前（50文字まで）"
                        autoComplete="nickname"
                        value={nameForm.data.name}
                        onChange={(event) => nameForm.setData('name', event.target.value)}
                        error={nameForm.errors.name}
                    />
                    <div>
                        <Button type="submit" disabled={nameForm.processing}>
                            名前を変える
                        </Button>
                    </div>
                </form>
            </section>

            <section className="flex flex-col gap-4 rounded-section border bg-card p-6 shadow-section">
                <h2 className="text-section-title font-semibold">共有ID</h2>
                <div className="flex flex-wrap items-center gap-3">
                    <span className="font-mono text-lg" aria-label="共有ID">
                        {shareId}
                    </span>
                    <CopyButton text={shareId} />
                </div>
                <div>
                    <ConfirmDialog
                        title="共有IDを作り直しますか？"
                        description="今の共有IDは使えなくなります。"
                        confirmLabel="作り直す"
                        onConfirm={regenerateShareId}
                        triggerLabel="共有IDを作り直す"
                        triggerProps={{ disabled: shareIdForm.processing }}
                    />
                </div>
            </section>

            <section className="flex flex-col gap-4 rounded-section border bg-card p-6 shadow-section">
                <h2 className="text-section-title font-semibold">パスワードの変更</h2>
                <PasswordChangeForm requiresCurrentPassword={requiresCurrentPassword} />
            </section>
        </div>
    );
}
