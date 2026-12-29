import * as inertia from '@inertiajs/react';
import { router } from '@inertiajs/react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, expect, test, vi } from 'vitest';

import { TOOLTIP_DELAY_MS } from '@/components/ui/tooltip';
import { AuthenticatedLayout } from '@/layouts';
import DashboardPage from '@/pages/Dashboard';

const page = vi.hoisted(() => ({ name: '太郎', canOpenAdmin: false }));

// usePage だけを差し替える（Link と router は本物。移る・送ると router.visit が呼ばれる）
vi.mock('@inertiajs/react', async (importOriginal) => {
    const actual = await importOriginal<typeof inertia>();

    return {
        ...actual,
        usePage: () => ({
            flash: {},
            props: {
                auth: { user: { name: page.name } },
                // サーバーは管理者にだけキーを足す（管理者でない人にはキーが無い）
                ...(page.canOpenAdmin ? { canOpenAdmin: true } : {}),
            },
        }),
    };
});

beforeAll(() => {
    // jsdom に無いもの（メニューの位置を決める部品が使う）
    globalThis.ResizeObserver ??= class {
        observe() {}
        unobserve() {}
        disconnect() {}
    } as unknown as typeof ResizeObserver;
});

afterEach(() => {
    cleanup();
    page.name = '太郎';
    page.canOpenAdmin = false;
    vi.restoreAllMocks();
    vi.useRealTimers();
});

/** 3-5a から、メニューはログインの後の外枠のヘッダーに置く。ダッシュボードを外枠に入れて描く */
function Dashboard() {
    return (
        <AuthenticatedLayout>
            <DashboardPage />
        </AuthenticatedLayout>
    );
}

function trigger() {
    return screen.getByRole('button', { name: 'アカウントのメニュー' });
}

/** キーボードだけで開く（ボタンに移って Enter） */
function openWithKeyboard() {
    trigger().focus();
    fireEvent.keyDown(trigger(), { key: 'Enter' });
}

// 一覧の1・3・22
test('ダッシュボードの器は、表示の名前の頭の1文字を入れたボタンで、押すとメニューが開く', () => {
    render(<Dashboard />);

    expect(trigger().textContent).toBe('太');
    expect(trigger().getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('menu')).toBeNull();

    fireEvent.pointerDown(trigger(), { button: 0, ctrlKey: false });

    expect(trigger().getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByRole('menu')).toBeTruthy();
    expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual([
        'プロフィール',
        'ログアウト',
    ]);
    cleanup();

    // 名前が変われば、頭の文字も変わる
    page.name = '花子';
    render(<Dashboard />);
    expect(trigger().textContent).toBe('花');
});

// 一覧の22
test('メニューのプロフィールを選ぶと、プロフィールの画面へ移る', () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => {});
    render(<Dashboard />);
    openWithKeyboard();

    const profile = screen.getByRole('menuitem', { name: 'プロフィール' });
    expect(profile.getAttribute('href')).toBe('/profile');
    fireEvent.click(profile);

    expect(visit).toHaveBeenCalledTimes(1);
    expect(String(visit.mock.calls[0]?.[0])).toContain('/profile');
});

// 一覧の23（画面の側）
test('管理者の画面の項目は、値が届いたときだけ出る', () => {
    page.canOpenAdmin = true;
    render(<Dashboard />);
    openWithKeyboard();
    expect(screen.getByRole('menuitem', { name: '管理者の画面' }).getAttribute('href')).toBe(
        '/admin',
    );
    cleanup();

    page.canOpenAdmin = false;
    render(<Dashboard />);
    openWithKeyboard();
    expect(screen.queryByRole('menuitem', { name: '管理者の画面' })).toBeNull();
});

// 一覧の22（別に置いていたログアウトと管理者の画面のリンクは、メニューへ移した）
test('メニューを開く前の画面には、ログアウトと管理者の画面の入口が無い', () => {
    page.canOpenAdmin = true;
    render(<Dashboard />);

    expect(screen.queryByRole('button', { name: 'ログアウト' })).toBeNull();
    expect(screen.queryByRole('link', { name: '管理者の画面' })).toBeNull();
    expect(screen.getByText('太郎')).toBeTruthy();
});

// 一覧の24
test('メニューは、キーボードだけで開いて項目に移れ、Escape で閉じてボタンに戻る', async () => {
    render(<Dashboard />);
    openWithKeyboard();

    expect(trigger().getAttribute('aria-expanded')).toBe('true');
    expect(trigger().getAttribute('aria-haspopup')).toBe('menu');
    // 開くと最初の項目に移る
    expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'プロフィール' }));
    // 矢印のキーで次の項目へ（部品は次の時刻に移す）
    fireEvent.keyDown(document.activeElement as Element, { key: 'ArrowDown' });
    await waitFor(() =>
        expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'ログアウト' })),
    );

    fireEvent.keyDown(document.activeElement as Element, { key: 'Escape' });
    expect(screen.queryByRole('menu')).toBeNull();
    expect(trigger().getAttribute('aria-expanded')).toBe('false');
    // 閉じた後、ボタンに戻る（部品は閉じ終えてから戻す）
    await waitFor(() => expect(document.activeElement).toBe(trigger()));
});

// 一覧の24
test('メニューの外を押すと閉じる', async () => {
    render(
        <>
            <Dashboard />
            <p>外</p>
        </>,
    );
    openWithKeyboard();
    expect(screen.getByRole('menu')).toBeTruthy();
    // 部品は、開いた次の時刻から外を押したかを見はじめる
    await new Promise((resolve) => setTimeout(resolve, 0));

    fireEvent.pointerDown(screen.getByText('外'));

    expect(screen.queryByRole('menu')).toBeNull();
    expect(trigger().getAttribute('aria-expanded')).toBe('false');
});

// 一覧の25（画面の側）
test('メニューのログアウトを選ぶと、POST /logout を送る', () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => {});
    render(<Dashboard />);
    openWithKeyboard();

    const logout = screen.getByRole('menuitem', { name: 'ログアウト' });
    logout.focus();
    fireEvent.keyDown(logout, { key: 'Enter' });

    expect(visit).toHaveBeenCalledTimes(1);
    expect(visit.mock.calls[0]?.[0]).toBe('/logout');
    expect(visit.mock.calls[0]?.[1]).toMatchObject({ method: 'post' });
});

/** マウスを器に乗せる（浮かぶ説明は、マウスのときだけ待ち時間の後に出る） */
function hover() {
    fireEvent.pointerMove(trigger(), { pointerType: 'mouse' });
}

/** マウスを器から離して、乗せ直す（部品は、一度離れるまで乗せ直しを数えない） */
function hoverAgain() {
    fireEvent.pointerLeave(trigger(), { pointerType: 'mouse' });
    hover();
}

// 3-5c の直しの一覧の5（マウス）
test('器にマウスを乗せると、約200ms 後に浮かぶ説明「アカウント」が出る。読み上げの名前は「アカウントのメニュー」のまま', () => {
    vi.useFakeTimers();
    render(<Dashboard />);
    expect(screen.queryByRole('tooltip')).toBeNull();

    hover();
    act(() => vi.advanceTimersByTime(TOOLTIP_DELAY_MS - 1));
    expect(screen.queryByRole('tooltip')).toBeNull();
    act(() => vi.advanceTimersByTime(1));
    expect(screen.getByRole('tooltip').textContent).toBe('アカウント');

    // 浮かぶ説明の Trigger とメニューの Trigger は、1つのボタンに重なる
    expect(screen.getAllByRole('button', { name: 'アカウントのメニュー' })).toHaveLength(1);
    expect(trigger().getAttribute('aria-haspopup')).toBe('menu');
    expect(trigger().textContent).toBe('太');
});

// 3-5c の直しの一覧の5（キーボード）
test('キーボードで器に移ると、待たずに浮かぶ説明「アカウント」が出る', () => {
    vi.useFakeTimers();
    render(<Dashboard />);

    act(() => trigger().focus());
    expect(screen.getByRole('tooltip').textContent).toBe('アカウント');
});

// 3-5c の直しの一覧の6
test('メニューを開くと浮かぶ説明は閉じ、開いている間はマウスを乗せても出ない。Esc でメニューが閉じる', () => {
    vi.useFakeTimers();
    render(<Dashboard />);

    hover();
    act(() => vi.advanceTimersByTime(TOOLTIP_DELAY_MS));
    expect(screen.getByRole('tooltip')).toBeTruthy();

    // キーボードで開く（出ている浮かぶ説明が閉じる）
    act(() => trigger().focus());
    fireEvent.keyDown(trigger(), { key: 'Enter' });
    expect(screen.getByRole('menu')).toBeTruthy();
    expect(screen.queryByRole('tooltip')).toBeNull();

    // 開いている間に乗せ直しても出ない
    hoverAgain();
    act(() => vi.advanceTimersByTime(TOOLTIP_DELAY_MS * 5));
    expect(screen.queryByRole('tooltip')).toBeNull();

    fireEvent.keyDown(document.activeElement as Element, { key: 'Escape' });
    expect(screen.queryByRole('menu')).toBeNull();
    expect(trigger().getAttribute('aria-expanded')).toBe('false');
});

// 3-5c の直しの一覧の6（マウスで押して開く）
test('浮かぶ説明が出ているときに器を押してメニューを開くと、浮かぶ説明は閉じる', () => {
    vi.useFakeTimers();
    render(<Dashboard />);

    hover();
    act(() => vi.advanceTimersByTime(TOOLTIP_DELAY_MS));
    expect(screen.getByRole('tooltip')).toBeTruthy();

    fireEvent.pointerDown(trigger(), { button: 0, ctrlKey: false, pointerType: 'mouse' });
    expect(screen.getByRole('menu')).toBeTruthy();
    expect(screen.queryByRole('tooltip')).toBeNull();

    hoverAgain();
    act(() => vi.advanceTimersByTime(TOOLTIP_DELAY_MS * 5));
    expect(screen.queryByRole('tooltip')).toBeNull();
});

// 3-5c の直しの一覧の6：メニューを閉じた後は、また出る（出さないのは開いている間だけ）
test('メニューを閉じた後に乗せ直すと、浮かぶ説明はまた出る', () => {
    vi.useFakeTimers();
    render(<Dashboard />);

    fireEvent.pointerDown(trigger(), { button: 0, ctrlKey: false, pointerType: 'mouse' });
    expect(screen.getByRole('menu')).toBeTruthy();
    fireEvent.keyDown(document.activeElement as Element, { key: 'Escape' });
    expect(screen.queryByRole('menu')).toBeNull();
    act(() => trigger().blur());

    hoverAgain();
    act(() => vi.advanceTimersByTime(TOOLTIP_DELAY_MS));
    expect(screen.getByRole('tooltip').textContent).toBe('アカウント');
});
