import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

import { COPY_MESSAGE_MS, CopyButton } from '@/components/copy-button';

const clipboard = vi.hoisted(() => ({ copyText: vi.fn<(text: string) => Promise<boolean>>() }));

vi.mock('@/lib/clipboard', () => clipboard);

beforeEach(() => {
    vi.useFakeTimers();
});

afterEach(() => {
    cleanup();
    vi.useRealTimers();
    clipboard.copyText.mockReset();
});

/** 押して、写す処理（Promise）が終わるまで進める */
async function press() {
    await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: '写す' }));
    });
}

// 3-3c の一覧の17
test('押すと「写しました」を出し、約2秒で消え、もう一度押すとまた出る', async () => {
    clipboard.copyText.mockResolvedValue(true);
    render(<CopyButton text="abcd1234" />);
    const status = screen.getByRole('status');
    expect(status.textContent).toBe('');

    await press();
    expect(clipboard.copyText).toHaveBeenCalledWith('abcd1234');
    expect(status.textContent).toBe('写しました。');

    act(() => vi.advanceTimersByTime(COPY_MESSAGE_MS - 1));
    expect(status.textContent).toBe('写しました。');
    act(() => vi.advanceTimersByTime(1));
    expect(status.textContent).toBe('');

    await press();
    expect(status.textContent).toBe('写しました。');
    expect(COPY_MESSAGE_MS).toBe(2000);
});

test('続けて押すと、表示を出し直し、最後に押してから約2秒で消える', async () => {
    clipboard.copyText.mockResolvedValue(true);
    render(<CopyButton text="abcd1234" />);
    const status = screen.getByRole('status');

    await press();
    const first = status.firstElementChild;
    act(() => vi.advanceTimersByTime(1500));
    await press();
    // 同じ文でも、表示の要素を作り直している（読み上げに、もう一度伝わる）
    expect(status.firstElementChild).not.toBe(first);

    act(() => vi.advanceTimersByTime(1500));
    expect(status.textContent).toBe('写しました。');
    act(() => vi.advanceTimersByTime(500));
    expect(status.textContent).toBe('');
});

test('写せなかったときは「写せませんでした」を出し、約2秒で消える', async () => {
    clipboard.copyText.mockResolvedValue(false);
    render(<CopyButton text="abcd1234" />);
    const status = screen.getByRole('status');

    await press();
    expect(status.textContent).toBe('写せませんでした。手で控えてください。');

    act(() => vi.advanceTimersByTime(COPY_MESSAGE_MS));
    expect(status.textContent).toBe('');
});
