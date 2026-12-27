import * as inertia from '@inertiajs/react';
import { cleanup, render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { afterEach, expect, test, vi } from 'vitest';

import { INPUT_CLASS } from '@/components/field-frame';
import Login from '@/pages/Login';
import PasswordChange from '@/pages/PasswordChange';
import PasswordReset from '@/pages/PasswordReset';
import Profile from '@/pages/Profile';
import Register from '@/pages/Register';

import { INPUT_HINTS } from './support/input-hints';

// usePage だけを差し替え、共有データの案内の文を渡す
vi.mock('@inertiajs/react', async (importOriginal) => {
    const actual = await importOriginal<typeof inertia>();

    return {
        ...actual,
        usePage: () => ({
            flash: {},
            props: { auth: { user: { name: '太郎' } }, inputHints: INPUT_HINTS },
        }),
    };
});

afterEach(() => {
    cleanup();
});

/** id の入力欄の aria-describedby が指す文（案内の文が無ければ空の配列） */
function describedById(id: string) {
    const input = document.getElementById(id);
    expect(input).not.toBeNull();

    return (input?.getAttribute('aria-describedby') ?? '')
        .split(' ')
        .filter((value) => value !== '')
        .map((value) => document.getElementById(value)?.textContent ?? null);
}

const profile = <Profile loginId="taro" shareId="abcdef123456" requiresCurrentPassword />;

// 3-5b3 の一覧の2・3：どの欄に案内の文が出るか（出ない欄は、aria-describedby も無い）
test.each<[string, ReactElement, Record<string, string | null>]>([
    [
        '登録',
        <Register />,
        {
            invitation_code: null,
            login_id: INPUT_HINTS.loginId,
            name: INPUT_HINTS.displayName,
            password: INPUT_HINTS.password,
            password_confirmation: null,
        },
    ],
    [
        'パスワードの再設定',
        <PasswordReset />,
        {
            login_id: null,
            recovery_code: INPUT_HINTS.recoveryCode,
            password: INPUT_HINTS.password,
            password_confirmation: null,
        },
    ],
    [
        '強制の変更',
        <PasswordChange />,
        { password: INPUT_HINTS.password, password_confirmation: null },
    ],
    [
        'プロフィール',
        profile,
        {
            name: INPUT_HINTS.displayName,
            current_password: null,
            password: INPUT_HINTS.password,
            password_confirmation: null,
        },
    ],
    ['ログイン', <Login status={null} />, { login_id: null, password: null }],
])('%sの画面の案内の文', (_name, page, expected) => {
    render(page);

    for (const [id, hint] of Object.entries(expected)) {
        expect(describedById(id)).toEqual(hint === null ? [] : [hint]);
    }
});

// 3-5b3 の一覧の7：ラベルに括弧の案内が無い
test('ラベルは短い名前だけで、括弧の案内を含まない（確認の欄の「（確認）」のほか）', () => {
    for (const page of [<Register />, <PasswordReset />, profile]) {
        render(page);
        const labels = Array.from(document.querySelectorAll('label[for]')).map(
            (label) => label.textContent ?? '',
        );
        for (const label of labels) {
            expect(label.replace('（確認）', '')).not.toMatch(/[（(]/);
        }
        cleanup();
    }
});

// 3-5b3 の一覧の1：使う15か所（登録5・再設定4・ログイン2・プロフィール4）で、ラベルと入力欄のクラスが同じ
test('入力欄を使う15か所で、ラベルと入力欄のクラスが同じ', () => {
    const labelClasses = new Set<string>();
    const inputClasses = new Set<string>();
    let count = 0;

    for (const page of [<Register />, <PasswordReset />, <Login status={null} />, profile]) {
        render(page);
        for (const label of Array.from(document.querySelectorAll('label[for]'))) {
            const input = document.getElementById(label.getAttribute('for') ?? '');
            labelClasses.add(label.className);
            // パスワードの欄は、目のボタンの分の右の余白（pr-10）だけが足される
            inputClasses.add(input?.className.replace(/ pr-10$/, '') ?? '');
            count += 1;
        }
        cleanup();
    }

    expect(count).toBe(15);
    expect([...labelClasses]).toEqual(['text-sm font-medium text-label']);
    expect([...inputClasses]).toEqual([INPUT_CLASS]);
});
