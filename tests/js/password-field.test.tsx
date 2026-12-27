import * as inertia from '@inertiajs/react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, expect, test, vi } from 'vitest';

import { TOOLTIP_DELAY_MS } from '@/components/icon-button';
import { PasswordField } from '@/components/password-field';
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

beforeAll(() => {
    // jsdom に無いもの（浮かぶ説明の位置を決める部品が使う）
    globalThis.ResizeObserver ??= class {
        observe() {}
        unobserve() {}
        disconnect() {}
    } as unknown as typeof ResizeObserver;
});

afterEach(() => {
    cleanup();
    vi.useRealTimers();
});

function renderField(onSubmit = vi.fn()) {
    render(
        <form
            onSubmit={(event) => {
                event.preventDefault();
                onSubmit();
            }}
        >
            <PasswordField
                id="password"
                label="パスワード"
                value="secret-pass"
                onChange={() => {}}
                autoComplete="new-password"
            />
        </form>,
    );

    return {
        input: screen.getByLabelText<HTMLInputElement>('パスワード'),
        onSubmit,
    };
}

test('初めは隠れている', () => {
    const { input } = renderField();

    expect(input.type).toBe('password');
});

test('目のボタンを押すと見え、もう一度押すと隠れる', () => {
    const { input } = renderField();

    fireEvent.click(screen.getByRole('button', { name: 'パスワードを表示' }));
    expect(input.type).toBe('text');

    fireEvent.click(screen.getByRole('button', { name: 'パスワードを隠す' }));
    expect(input.type).toBe('password');
});

test('目の絵は今の状態を表す（隠れているときは閉じた目、見えているときは開いた目）', () => {
    renderField();
    const button = screen.getByRole('button');
    const icon = () => button.querySelector('svg')?.getAttribute('data-icon');

    expect(icon()).toBe('eye-off');
    fireEvent.click(button);
    expect(icon()).toBe('eye');
    fireEvent.click(button);
    expect(icon()).toBe('eye-off');
});

test('目のボタンを押しても、フォームは送られない', () => {
    const { onSubmit } = renderField();

    fireEvent.click(screen.getByRole('button', { name: 'パスワードを表示' }));
    fireEvent.click(screen.getByRole('button', { name: 'パスワードを隠す' }));

    expect(onSubmit).not.toHaveBeenCalled();
});

test('ボタンの読み上げの名前が、状態に合わせて変わる', () => {
    renderField();
    const button = screen.getByRole('button');

    expect(button.getAttribute('aria-label')).toBe('パスワードを表示');
    fireEvent.click(button);
    expect(button.getAttribute('aria-label')).toBe('パスワードを隠す');
    fireEvent.click(button);
    expect(button.getAttribute('aria-label')).toBe('パスワードを表示');
});

test('登録の2つのパスワードの欄は、それぞれ別に切り替わる', () => {
    render(<Register />);
    const password = screen.getByLabelText<HTMLInputElement>('パスワード');
    const confirmation = screen.getByLabelText<HTMLInputElement>('パスワード（確認）');
    const [passwordButton, confirmationButton] = screen.getAllByRole('button', {
        name: 'パスワードを表示',
    });

    expect(password.type).toBe('password');
    expect(confirmation.type).toBe('password');

    fireEvent.click(passwordButton);
    expect(password.type).toBe('text');
    expect(confirmation.type).toBe('password');

    fireEvent.click(confirmationButton);
    expect(password.type).toBe('text');
    expect(confirmation.type).toBe('text');

    fireEvent.click(passwordButton);
    expect(password.type).toBe('password');
    expect(confirmation.type).toBe('text');
});

// 3-5b3 の一覧の9：目のボタンは、アイコンだけのボタンの決まりに合う
test('目のボタンは、ghost の icon の段（40px）で、aria-controls で入力欄を指す', () => {
    const { input } = renderField();
    const button = screen.getByRole('button', { name: 'パスワードを表示' });

    expect(button.getAttribute('aria-controls')).toBe(input.id);
    expect(input.id).toBe('password');
    expect(button.getAttribute('type')).toBe('button');
    expect(button.getAttribute('data-variant')).toBe('ghost');
    expect(button.getAttribute('data-size')).toBe('icon');
    expect(button.className.split(' ')).toContain('size-10');
    expect(button.textContent).toBe('');
});

// 3-5b3 の一覧の9：浮かぶ説明は「表示」「隠す」
test('マウスを乗せると、浮かぶ説明「表示」が出て、見えている間は「隠す」', () => {
    vi.useFakeTimers();
    renderField();
    const button = screen.getByRole('button', { name: 'パスワードを表示' });

    fireEvent.pointerMove(button, { pointerType: 'mouse' });
    act(() => vi.advanceTimersByTime(TOOLTIP_DELAY_MS));
    expect(screen.getByRole('tooltip').textContent).toBe('表示');

    // 押すと浮かぶ説明は閉じる。マウスを一度外して乗せ直すと、また出る
    fireEvent.click(button);
    fireEvent.pointerLeave(button, { pointerType: 'mouse' });
    fireEvent.pointerMove(button, { pointerType: 'mouse' });
    act(() => vi.advanceTimersByTime(TOOLTIP_DELAY_MS));
    expect(screen.getByRole('tooltip').textContent).toBe('隠す');
});
