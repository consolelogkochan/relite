import * as inertia from '@inertiajs/react';
import { cleanup, render, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { afterEach, expect, test, vi } from 'vitest';

import Login from '@/pages/Login';
import PasswordReset from '@/pages/PasswordReset';
import Register from '@/pages/Register';

import { INPUT_HINTS } from './support/input-hints';

// usePage だけを差し替え、共有データの案内の文を渡す（useForm と router は本物）
vi.mock('@inertiajs/react', async (importOriginal) => {
    const actual = await importOriginal<typeof inertia>();

    return {
        ...actual,
        usePage: () => ({ flash: {}, props: { auth: { user: null }, inputHints: INPUT_HINTS } }),
    };
});

afterEach(() => {
    cleanup();
});

test.each<[string, ReactElement]>([
    ['ログイン', <Login status={null} />],
    ['登録', <Register />],
    ['パスワードの再設定', <PasswordReset />],
])('%sの画面に、玄関へ戻る入口がある', (_name, page) => {
    render(page);

    expect(screen.getByRole('link', { name: 'トップへ戻る' }).getAttribute('href')).toBe('/');
});
