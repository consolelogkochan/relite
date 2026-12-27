import * as inertia from '@inertiajs/react';
import { router } from '@inertiajs/react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';

import Login from '@/pages/Login';
import PasswordReset from '@/pages/PasswordReset';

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

test('ログインの画面に「パスワードを忘れたとき」の入口がある', () => {
    render(<Login status={null} />);

    expect(screen.getByRole('link', { name: 'パスワードを忘れたとき' }).getAttribute('href')).toBe(
        '/password/reset',
    );
});

// 3-5b2 の一覧の1・2：画面に移ってきたときの知らせは、知らせの部品の置き場所に出て、消えない
test('ログインの画面に、再設定の後の知らせが、知らせの部品の帯で出て、時間が経っても消えない', () => {
    vi.useFakeTimers();
    render(<Login status="新しいパスワードでログインしてください。" />);

    const status = document.querySelector('[data-slot="status-message"]');
    expect(status?.getAttribute('role')).toBe('status');
    expect(status?.textContent).toBe('新しいパスワードでログインしてください。');
    expect(status?.firstElementChild?.className.split(' ')).toContain('bg-success-bg');

    act(() => vi.advanceTimersByTime(60_000));
    expect(status?.textContent).toBe('新しいパスワードでログインしてください。');
    vi.useRealTimers();
});

test('再設定の画面に、ログインの画面へ戻る入口がある', () => {
    render(<PasswordReset />);

    expect(screen.getByRole('link', { name: 'ログインの画面へ戻る' }).getAttribute('href')).toBe(
        '/login',
    );
});

test('再設定の画面のパスワードの2つの欄は、目のボタンつきの欄（PasswordField）', () => {
    render(<PasswordReset />);

    expect(screen.getByLabelText<HTMLInputElement>('新しいパスワード').type).toBe('password');
    expect(screen.getByLabelText<HTMLInputElement>('新しいパスワード（確認）').type).toBe(
        'password',
    );
    expect(screen.getAllByRole('button', { name: 'パスワードを表示' })).toHaveLength(2);
});

test('再設定の画面で、変換中の Enter では送らず、ふつうの Enter では送る', () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => {});
    render(<PasswordReset />);
    const recoveryCode = screen.getByLabelText('回復コード');

    fireEvent.keyDown(recoveryCode, { key: 'Enter', isComposing: true });
    expect(visit).not.toHaveBeenCalled();

    fireEvent.keyDown(recoveryCode, { key: 'Enter' });
    expect(visit).toHaveBeenCalledTimes(1);
    expect(visit.mock.calls[0]?.[0]).toBe('/password/reset');
});
