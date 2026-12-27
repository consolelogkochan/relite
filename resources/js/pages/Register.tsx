import { Link, useForm, usePage } from '@inertiajs/react';
import type { FormEvent } from 'react';

import { Field } from '@/components/field';
import { PasswordField } from '@/components/password-field';
import { Button } from '@/components/ui/button';
import { submitOnEnter } from '@/lib/ime';
import type { SharedProps } from '@/types';

export default function Register() {
    const { inputHints } = usePage<SharedProps>().props;
    const { data, setData, post, processing, errors } = useForm({
        invitation_code: '',
        login_id: '',
        name: '',
        password: '',
        password_confirmation: '',
    });

    const submit = () => {
        post('/register', {
            onFinish: () =>
                setData((previous) => ({ ...previous, password: '', password_confirmation: '' })),
        });
    };

    const onSubmit = (event: FormEvent) => {
        event.preventDefault();
        submit();
    };

    return (
        <>
            <h1 className="text-panel-title font-bold">登録</h1>
            <form
                onSubmit={onSubmit}
                onKeyDown={(event) => submitOnEnter(event, submit)}
                className="flex flex-col gap-4"
            >
                <Field
                    id="invitation_code"
                    label="招待コード"
                    autoComplete="off"
                    value={data.invitation_code}
                    onChange={(event) => setData('invitation_code', event.target.value)}
                    error={errors.invitation_code}
                />
                <Field
                    id="login_id"
                    label="ログインID"
                    hint={inputHints.loginId}
                    autoComplete="username"
                    value={data.login_id}
                    onChange={(event) => setData('login_id', event.target.value)}
                    error={errors.login_id}
                />
                <Field
                    id="name"
                    label="表示の名前"
                    hint={inputHints.displayName}
                    autoComplete="nickname"
                    value={data.name}
                    onChange={(event) => setData('name', event.target.value)}
                    error={errors.name}
                />
                <PasswordField
                    id="password"
                    label="パスワード"
                    hint={inputHints.password}
                    autoComplete="new-password"
                    value={data.password}
                    onChange={(event) => setData('password', event.target.value)}
                    error={errors.password}
                />
                <PasswordField
                    id="password_confirmation"
                    label="パスワード（確認）"
                    autoComplete="new-password"
                    value={data.password_confirmation}
                    onChange={(event) => setData('password_confirmation', event.target.value)}
                    error={errors.password_confirmation}
                />
                <Button type="submit" disabled={processing} size="lg" className="w-full">
                    登録
                </Button>
            </form>
            <p className="text-sm">
                アカウントがある人は{' '}
                <Link href="/login" className="text-link underline hover:text-link-hover">
                    ログイン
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
