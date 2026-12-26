import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';

import { STATUS_MESSAGE_MS, StatusMessage, useStatusMessage } from '@/components/status-message';

afterEach(() => {
    cleanup();
    vi.useRealTimers();
});

const BAND = ['rounded-lg', 'border', 'border-success-border', 'bg-success-bg', 'px-3', 'py-2'];

function Timed({ text }: { text: string }) {
    const { message, show } = useStatusMessage();

    return (
        <>
            <button type="button" onClick={() => show(text)}>
                出す
            </button>
            <StatusMessage message={message} />
        </>
    );
}

// 3-5b2 の一覧の1・2・3（その画面での操作の結果）
test('操作の結果の知らせは、置き場所（role="status"）を初めから置き、薄い緑の帯で出し、約5秒で消える', () => {
    vi.useFakeTimers();
    render(<Timed text="表示の名前を変えました。" />);
    const status = screen.getByRole('status');
    expect(status.textContent).toBe('');
    expect(status.children).toHaveLength(0);

    act(() => screen.getByRole('button', { name: '出す' }).click());
    expect(status.textContent).toBe('表示の名前を変えました。');
    const band = status.firstElementChild?.className.split(' ') ?? [];
    expect(band).toEqual(expect.arrayContaining([...BAND, 'text-success']));

    act(() => vi.advanceTimersByTime(STATUS_MESSAGE_MS));
    expect(status.textContent).toBe('');
});

// 3-5b2 の一覧の1・2（画面に移ってきたときの知らせ）
test('画面に移ってきたときの知らせは、同じ帯で出し、時間が経っても消えない。文が無ければ帯も出ない', () => {
    vi.useFakeTimers();
    const { rerender } = render(<StatusMessage text="新しいパスワードでログインしてください。" />);
    const status = screen.getByRole('status');
    expect(status.textContent).toBe('新しいパスワードでログインしてください。');
    expect(status.firstElementChild?.className.split(' ')).toEqual(
        expect.arrayContaining([...BAND, 'text-success']),
    );

    act(() => vi.advanceTimersByTime(STATUS_MESSAGE_MS * 10));
    expect(status.textContent).toBe('新しいパスワードでログインしてください。');

    rerender(<StatusMessage text={null} />);
    expect(screen.getByRole('status').children).toHaveLength(0);
});
