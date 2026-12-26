import { Link, useForm } from '@inertiajs/react';
import type { FormEvent } from 'react';

import { Field } from '@/components/field';
import { PasswordField } from '@/components/password-field';
import { StatusMessage } from '@/components/status-message';
import { Button } from '@/components/ui/button';
import { submitOnEnter } from '@/lib/ime';

type LoginProps = {
    status: string | null;
};

export default function Login({ status }: LoginProps) {
    const { data, setData, post, processing, errors } = useForm({
        login_id: '',
        password: '',
        remember: false,
    });

    const submit = () => {
        post('/login', { onFinish: () => setData('password', '') });
    };

    const onSubmit = (event: FormEvent) => {
        event.preventDefault();
        submit();
    };

    return (
        <>
            <h1 className="text-panel-title font-bold">ログイン</h1>
            {/* 画面に移ってきたときの知らせ（再設定の後など）。消さない */}
            <StatusMessage text={status} />
            <form
                onSubmit={onSubmit}
                onKeyDown={(event) => submitOnEnter(event, submit)}
                className="flex flex-col gap-4"
            >
                <Field
                    id="login_id"
                    label="ログインID"
                    autoComplete="username"
                    value={data.login_id}
                    onChange={(event) => setData('login_id', event.target.value)}
                    error={errors.login_id}
                />
                <PasswordField
                    id="password"
                    label="パスワード"
                    autoComplete="current-password"
                    value={data.password}
                    onChange={(event) => setData('password', event.target.value)}
                    error={errors.password}
                />
                <label className="flex items-center gap-2 text-sm">
                    <input
                        type="checkbox"
                        className="size-4 accent-primary"
                        name="remember"
                        checked={data.remember}
                        onChange={(event) => setData('remember', event.target.checked)}
                    />
                    ログインしたままにする
                </label>
                <Button type="submit" disabled={processing} size="lg" className="w-full">
                    ログイン
                </Button>
            </form>
            <p className="text-sm">
                <Link href="/password/reset" className="text-link underline hover:text-link-hover">
                    パスワードを忘れたとき
                </Link>
            </p>
            <p className="text-sm">
                アカウントが無い人は{' '}
                <Link href="/register" className="text-link underline hover:text-link-hover">
                    登録
                </Link>
            </p>
            <p className="text-sm">
                <Link href="/" className="text-link underline hover:text-link-hover">
                    トップへ戻る
                </Link>
            </p>
        </>
    );
}
