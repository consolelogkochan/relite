import * as inertia from '@inertiajs/react';
import { router } from '@inertiajs/react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';

import PasswordChange from '@/pages/PasswordChange';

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
    vi.restoreAllMocks();
});

// 3-3c の一覧の12（画面の側。今のパスワードは尋ねない）
test('変える画面は、新しいパスワードと確認の2つの欄（目のボタンつき）だけで、今のパスワードの欄が無い', () => {
    render(<PasswordChange />);

    expect(screen.getByLabelText<HTMLInputElement>('新しいパスワード').type).toBe('password');
    expect(screen.getByLabelText<HTMLInputElement>('新しいパスワード（確認）').type).toBe(
        'password',
    );
    expect(screen.getAllByRole('button', { name: 'パスワードを表示' })).toHaveLength(2);
    expect(screen.queryByLabelText(/今のパスワード/)).toBeNull();
    expect(screen.getByRole('button', { name: '変える' })).toBeTruthy();
});

// 3-3c の一覧の11（画面の側。ログアウトはできる）
test('変える画面に、ログアウトのボタンがある', () => {
    render(<PasswordChange />);

    expect(screen.getByRole('button', { name: 'ログアウト' })).toBeTruthy();
});

// 3-3c の一覧の18（画面の側）
test('変える画面で、変換中の Enter では送らず、ふつうの Enter では送る', () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => {});
    render(<PasswordChange />);
    const password = screen.getByLabelText('新しいパスワード');

    fireEvent.keyDown(password, { key: 'Enter', isComposing: true });
    expect(visit).not.toHaveBeenCalled();

    fireEvent.keyDown(password, { key: 'Enter' });
    expect(visit).toHaveBeenCalledTimes(1);
    expect(visit.mock.calls[0]?.[0]).toBe('/password/change');
    expect(visit.mock.calls[0]?.[1]).toMatchObject({ method: 'put' });
});
