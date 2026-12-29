import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Copy } from 'lucide-react';
import { afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest';

import { IconButton } from '@/components/icon-button';
import { TOOLTIP_DELAY_MS } from '@/components/ui/tooltip';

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
});

function renderButton(onClick = vi.fn()) {
    render(
        <IconButton label="共有IDをコピー" tooltip="コピー" icon={<Copy />} onClick={onClick} />,
    );

    return { onClick, button: screen.getByRole('button', { name: '共有IDをコピー' }) };
}

// 3-5b2 の一覧の5（マウス）
test('マウスを乗せると、約200ms 後に浮かぶ説明「コピー」が出て、Esc で閉じる', () => {
    const { button } = renderButton();
    expect(screen.queryByRole('tooltip')).toBeNull();

    fireEvent.pointerMove(button, { pointerType: 'mouse' });
    act(() => vi.advanceTimersByTime(TOOLTIP_DELAY_MS - 1));
    expect(screen.queryByRole('tooltip')).toBeNull();
    act(() => vi.advanceTimersByTime(1));
    expect(screen.getByRole('tooltip').textContent).toBe('コピー');
    expect(TOOLTIP_DELAY_MS).toBe(200);

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('tooltip')).toBeNull();
});

// 3-5b2 の一覧の5（キーボード）。Radix の浮かぶ説明は、キーボードで移ったときは待たずに出す（待ち時間はマウスだけ）
test('キーボードで移ると、待たずに浮かぶ説明「コピー」が出て、Esc で閉じる', () => {
    const { button } = renderButton();

    act(() => button.focus());
    expect(screen.getByRole('tooltip').textContent).toBe('コピー');

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('tooltip')).toBeNull();
});

// 3-5b2 の一覧の6・7（アイコンだけのボタンの決まり）
test('アイコンだけのボタンは、読み上げの名前を持つ ghost の icon の段（40px）で、押すと処理を呼ぶ', () => {
    const { button, onClick } = renderButton();

    expect(button.getAttribute('data-variant')).toBe('ghost');
    expect(button.getAttribute('data-size')).toBe('icon');
    expect(button.className.split(' ')).toContain('size-10');
    expect(button.textContent).toBe('');

    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
});
