import { Link, useForm } from '@inertiajs/react';
import type { FormEvent } from 'react';

import { PasswordField } from '@/components/password-field';
import { Button } from '@/components/ui/button';
import { submitOnEnter } from '@/lib/ime';

/**
 * パスワードを変える画面。今は、仮のパスワードでログインした人だけが来る（変えるまで、ほかの画面には入れない）。
 * 今のパスワードは尋ねない。変えると、回復コードを作り直して見せ、新しいパスワードでログインし直してもらう
 */
export default function PasswordChange() {
    const { data, setData, put, processing, errors } = useForm({
        password: '',
        password_confirmation: '',
    });

    const submit = () => {
        put('/password/change', {
            onFinish: () => setData({ password: '', password_confirmation: '' }),
        });
    };

    const onSubmit = (event: FormEvent) => {
        event.preventDefault();
        submit();
    };

    return (
        <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-6 px-4">
            <h1 className="text-2xl font-semibold">パスワードの変更</h1>
            <p className="text-sm">
                仮のパスワードでログインしました。新しいパスワードを決めるまで、ほかの画面は使えません。
                変えると、回復コードを新しく作り直して1回だけ見せます。その後、新しいパスワードでログインし直してください。
            </p>
            <form
                onSubmit={onSubmit}
                onKeyDown={(event) => submitOnEnter(event, submit)}
                className="flex flex-col gap-4"
            >
                <PasswordField
                    id="password"
                    label="新しいパスワード（8文字以上）"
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
                <Button type="submit" disabled={processing}>
                    変える
                </Button>
            </form>
            <p className="text-sm">
                <Link href="/logout" method="post" as="button" className="underline">
                    ログアウト
                </Link>
            </p>
        </main>
    );
}
