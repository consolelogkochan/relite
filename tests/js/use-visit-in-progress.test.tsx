import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';

import { useVisitInProgress } from '@/lib/use-visit-in-progress';

import { finishVisit, startVisit } from './support/inertia-visit';

afterEach(() => {
    cleanup();
});

function Probe() {
    return <p data-testid="state">{useVisitInProgress() ? '送っている間' : '止まっている'}</p>;
}

function state() {
    return screen.getByTestId('state').textContent;
}

// 3-5b4 の一覧の5・9
test('送信の始まりの知らせで「送っている間」になり、同じ送信の終わりの知らせで戻る', () => {
    render(<Probe />);
    expect(state()).toBe('止まっている');

    const visit = startVisit({ url: '/profile/name' });
    expect(state()).toBe('送っている間');

    finishVisit(visit);
    expect(state()).toBe('止まっている');
});

// 3-5b4 の一覧の5（2つが重なったとき）
test('2つの送信が重なったら、両方の終わりの知らせが来るまで「送っている間」のまま', () => {
    render(<Probe />);

    const first = startVisit({ url: '/profile/name' });
    const second = startVisit({ url: '/profile/share-id' });
    finishVisit(first);
    expect(state()).toBe('送っている間');

    finishVisit(second);
    expect(state()).toBe('止まっている');
});

// 3-5b4 の一覧の5（数えないもの）
test('先読み（prefetch）の始まりは数えず、組の無い終わりの知らせは無視する', () => {
    render(<Probe />);

    startVisit({ url: '/dashboard', prefetch: true });
    expect(state()).toBe('止まっている');

    // 描かれる前に始まった送信の終わり（組が無い）が来ても、変わらない
    const visit = startVisit({ url: '/profile/name' });
    finishVisit({ url: '/profile/name' });
    expect(state()).toBe('送っている間');

    finishVisit(visit);
    expect(state()).toBe('止まっている');
});

// 3-5b4 の一覧の5（片づけ）
test('部品を外すと、始まりと終わりの知らせを聞くのをやめる', () => {
    const remove = vi.spyOn(document, 'removeEventListener');
    const { unmount } = render(<Probe />);
    unmount();

    const removed = remove.mock.calls.map(([type]) => type);
    expect(removed).toContain('inertia:start');
    expect(removed).toContain('inertia:finish');
    remove.mockRestore();
});
