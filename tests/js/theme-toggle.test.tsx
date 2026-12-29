import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest';

import { TOOLTIP_DELAY_MS } from '@/components/ui/tooltip';
import { ThemeToggle } from '@/components/theme-toggle';
import { THEME_STORAGE_KEY } from '@/lib/theme';

beforeAll(() => {
    // jsdom に無いもの（浮かぶ説明の位置を決める部品が使う）
    globalThis.ResizeObserver ??= class {
        observe() {}
        unobserve() {}
        disconnect() {}
    } as unknown as typeof ResizeObserver;
});

beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.classList.remove('dark');
});

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.useRealTimers();
});

const isDark = () => document.documentElement.classList.contains('dark');

/** ボタンの中のアイコン（lucide は svg に lucide-<名前> の class を付ける） */
const iconOf = (button: HTMLElement) => button.querySelector('svg')?.getAttribute('class') ?? '';

// 一覧の1：明るい表示のとき
test('明るい表示のとき、読み上げの名前は「暗い表示にする」、アイコンは太陽、浮かぶ説明は「暗い表示」', () => {
    vi.useFakeTimers();
    render(<ThemeToggle />);

    const button = screen.getByRole('button', { name: '暗い表示にする' });
    expect(iconOf(button)).toContain('lucide-sun');

    fireEvent.pointerMove(button, { pointerType: 'mouse' });
    act(() => vi.advanceTimersByTime(TOOLTIP_DELAY_MS));
    expect(screen.getByRole('tooltip').textContent).toBe('暗い表示');
});

// 一覧の1：暗い表示のとき（head の処理が印を付けた後に描かれた場合）
test('暗い表示のとき、読み上げの名前は「明るい表示にする」、アイコンは月、浮かぶ説明は「明るい表示」', () => {
    vi.useFakeTimers();
    document.documentElement.classList.add('dark');
    render(<ThemeToggle />);

    const button = screen.getByRole('button', { name: '明るい表示にする' });
    expect(iconOf(button)).toContain('lucide-moon');

    fireEvent.pointerMove(button, { pointerType: 'mouse' });
    act(() => vi.advanceTimersByTime(TOOLTIP_DELAY_MS));
    expect(screen.getByRole('tooltip').textContent).toBe('明るい表示');
});

// 一覧の2：押すと印と覚えが替わり、ボタンの名前とアイコンも替わる
test('押すと、印が付く・外れ、覚えに dark・light が書かれる', () => {
    render(<ThemeToggle />);

    fireEvent.click(screen.getByRole('button', { name: '暗い表示にする' }));
    expect(isDark()).toBe(true);
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
    const toLight = screen.getByRole('button', { name: '明るい表示にする' });
    expect(iconOf(toLight)).toContain('lucide-moon');

    fireEvent.click(toLight);
    expect(isDark()).toBe(false);
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');
    expect(iconOf(screen.getByRole('button', { name: '暗い表示にする' }))).toContain('lucide-sun');
});

// 一覧の5：覚えが使えなくても、押せばその画面の間は切り替わる
test('覚えに書けないブラウザでも、押せば切り替わり、画面は壊れない', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new Error('SecurityError');
    });
    render(<ThemeToggle />);

    fireEvent.click(screen.getByRole('button', { name: '暗い表示にする' }));
    expect(isDark()).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: '明るい表示にする' }));
    expect(isDark()).toBe(false);
});
