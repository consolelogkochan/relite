import { useForm, usePage } from '@inertiajs/react';
import type { FormEvent } from 'react';

import { PasswordField } from '@/components/password-field';
import { Button } from '@/components/ui/button';
import { submitOnEnter } from '@/lib/ime';
import { useVisitInProgress } from '@/lib/use-visit-in-progress';
import type { SharedProps } from '@/types';

type PasswordChangeFormProps = {
    /**
     * 今のパスワードの欄を出すか（ふだんの変更のとき）。サーバーが利用者の印で決めた値を渡す。
     * 欄を出さなくても、サーバーは印で強制かふだんかを決めるので、この値で今のパスワードを飛ばすことはできない
     */
    requiresCurrentPassword: boolean;
};

/**
 * パスワードを変える部品。強制の画面（PasswordChange）とプロフィールの画面の両方で使う。
 * 送り先は1つ（PUT /password/change）。変えると、回復コードを作り直して1回だけ見せ、
 * 全部の端末からログアウトして、新しいパスワードでログインし直してもらう
 */
export function PasswordChangeForm({ requiresCurrentPassword }: PasswordChangeFormProps) {
    const { inputHints } = usePage<SharedProps>().props;
    const { data, setData, put, errors, reset } = useForm({
        current_password: '',
        password: '',
        password_confirmation: '',
    });

    // 画面のどれかを送っている間は、この欄の送信も止める（プロフィールでは、ほかの区画の送信と1つずつにする）
    const visitInProgress = useVisitInProgress();

    const submit = () => {
        if (visitInProgress) {
            return;
        }
        put('/password/change', {
            preserveScroll: true,
            onFinish: () => reset(),
        });
    };

    const onSubmit = (event: FormEvent) => {
        event.preventDefault();
        submit();
    };

    return (
        <form
            onSubmit={onSubmit}
            onKeyDown={(event) => submitOnEnter(event, submit)}
            className="flex flex-col gap-4"
        >
            {requiresCurrentPassword && (
                <>
                    <p className="text-sm">
                        パスワードを変えると、回復コードも新しく作り直します（前の回復コードは使えなくなります）。
                        新しい回復コードを1回だけ見せた後、全部の端末からログアウトするので、新しいパスワードでログインし直してください。
                    </p>
                    <PasswordField
                        id="current_password"
                        label="今のパスワード"
                        autoComplete="current-password"
                        value={data.current_password}
                        onChange={(event) => setData('current_password', event.target.value)}
                        error={errors.current_password}
                    />
                </>
            )}
            <PasswordField
                id="password"
                label="新しいパスワード"
                hint={inputHints.password}
                autoComplete="new-password"
                value={data.password}
                onChange={(event) => setData('password', event.target.value)}
                error={errors.password}
            />
            <PasswordField
                id="password_confirmation"
                label="新しいパスワード（確認）"
                autoComplete="new-password"
                value={data.password_confirmation}
                onChange={(event) => setData('password_confirmation', event.target.value)}
                error={errors.password_confirmation}
            />
            <div>
                <Button type="submit" disabled={visitInProgress}>
                    変える
                </Button>
            </div>
        </form>
    );
}
