import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest';

import { COPY_MESSAGE_MS, CopyButton } from '@/components/copy-button';
import { TOOLTIP_DELAY_MS } from '@/components/icon-button';

const clipboard = vi.hoisted(() => ({ copyText: vi.fn<(text: string) => Promise<boolean>>() }));

vi.mock('@/lib/clipboard', () => clipboard);

beforeAll(() => {
    // jsdom に無いもの（浮かぶ説明の位置を決める部品が使う）
    globalThis.ResizeObserver ??= class {
        observe() {}
        unobserve() {}
        disconnect() {}
    } as unknown as typeof ResizeObserver;
});

beforeEach(() => {
    vi.useFakeTimers();
});

afterEach(() => {
    cleanup();
    vi.useRealTimers();
    clipboard.copyText.mockReset();
});

function button() {
    return screen.getByRole('button', { name: '共有IDをコピー' });
}

/** ボタンの中のアイコンの印（copy＝コピーの印、copied＝済みの印） */
function icon() {
    return button().querySelector('svg')?.getAttribute('data-icon');
}

/** 押して、コピーの処理（Promise）が終わるまで進める */
async function press() {
    await act(async () => {
        fireEvent.click(button());
    });
}

// 3-3c の一覧の17。3-5b2 の一覧の7・8
test('アイコンだけのボタンで、読み上げの名前は「〇〇をコピー」。押すと済みの印に替わり、見えない文で「コピーしました」を伝え、約2秒で戻る', async () => {
    clipboard.copyText.mockResolvedValue(true);
    render(<CopyButton text="abcd1234" label="共有ID" />);
    const status = screen.getByRole('status');
    // 目に見える文字は無い（アイコンだけ）
    expect(button().textContent).toBe('');
    expect(icon()).toBe('copy');
    expect(status.textContent).toBe('');

    await press();
    expect(clipboard.copyText).toHaveBeenCalledWith('abcd1234');
    expect(icon()).toBe('copied');
    expect(status.textContent).toBe('コピーしました。');
    // 読み上げに伝える文は、目には見えない
    expect(status.firstElementChild?.className.split(' ')).toContain('sr-only');

    act(() => vi.advanceTimersByTime(COPY_MESSAGE_MS - 1));
    expect(icon()).toBe('copied');
    act(() => vi.advanceTimersByTime(1));
    expect(icon()).toBe('copy');
    expect(status.textContent).toBe('');

    await press();
    expect(status.textContent).toBe('コピーしました。');
    expect(COPY_MESSAGE_MS).toBe(2000);
});

test('続けて押すと、表示を出し直し、最後に押してから約2秒で消える', async () => {
    clipboard.copyText.mockResolvedValue(true);
    render(<CopyButton text="abcd1234" label="共有ID" />);
    const status = screen.getByRole('status');

    await press();
    const first = status.firstElementChild;
    act(() => vi.advanceTimersByTime(1500));
    await press();
    // 同じ文でも、表示の要素を作り直している（読み上げに、もう一度伝わる）
    expect(status.firstElementChild).not.toBe(first);

    act(() => vi.advanceTimersByTime(1500));
    expect(status.textContent).toBe('コピーしました。');
    act(() => vi.advanceTimersByTime(500));
    expect(status.textContent).toBe('');
});

// 3-5b2 の一覧の9
test('コピーできなかったときは、赤い文を目に見える形で出し、アイコンは替えず、約2秒で消える', async () => {
    clipboard.copyText.mockResolvedValue(false);
    render(<CopyButton text="abcd1234" label="共有ID" />);
    const status = screen.getByRole('status');

    await press();
    expect(status.textContent).toBe('コピーできませんでした。手で控えてください。');
    const classes = status.firstElementChild?.className.split(' ') ?? [];
    expect(classes).toContain('text-destructive');
    expect(classes).not.toContain('sr-only');
    expect(icon()).toBe('copy');

    act(() => vi.advanceTimersByTime(COPY_MESSAGE_MS));
    expect(status.textContent).toBe('');
});

// 3-5b2 の一覧の7（浮かぶ説明）
test('マウスを乗せると、浮かぶ説明「コピー」が出る', () => {
    render(<CopyButton text="abcd1234" label="共有ID" />);

    fireEvent.pointerMove(button(), { pointerType: 'mouse' });
    act(() => vi.advanceTimersByTime(TOOLTIP_DELAY_MS));
    expect(screen.getByRole('tooltip').textContent).toBe('コピー');
});
