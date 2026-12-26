import type * as inertia from '@inertiajs/react';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';

import { STATUS_MESSAGE_MS } from '@/components/status-message';
import Admin from '@/pages/Admin';

import { finishVisit, startVisit } from './support/inertia-visit';

const page = vi.hoisted(() => ({
    flash: {} as Record<string, unknown>,
    post: vi.fn(),
}));

// usePage と useForm を差し替える。router は本物（送っている間かの仕組みが、送信の知らせを聞く）
vi.mock('@inertiajs/react', async (importOriginal) => {
    const actual = await importOriginal<typeof inertia>();

    return {
        router: actual.router,
        usePage: () => ({ flash: page.flash, props: { auth: { user: { name: '太郎' } } } }),
        useForm: () => ({ post: page.post }),
        Link: ({ href, children }: { href: string; children: React.ReactNode }) => (
            <a href={href}>{children}</a>
        ),
    };
});

afterEach(() => {
    cleanup();
    page.flash = {};
    page.post.mockReset();
    vi.restoreAllMocks();
});

type UserRow = Parameters<typeof Admin>[0]['users'][number];

function userRow(override: Partial<UserRow> = {}): UserRow {
    return {
        loginId: 'taro',
        name: '太郎',
        isAdmin: false,
        hasRecoveryCode: true,
        invitationCode: null,
        createdAt: '2026-11-28',
        temporaryPasswordIssuedAt: null,
        ...override,
    };
}

// 一覧の17。3-5a で、戻る入口は外枠のヘッダーの「ReLite」に移した（tests/js/layouts.test.tsx）
test('管理者の画面の中身には、見出しがあり、ログインの後の画面へ戻るリンクは置かない', () => {
    render(<Admin invitationCodes={[]} users={[]} />);

    expect(screen.getByRole('heading', { level: 1, name: '管理者の画面' })).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'ログインの後の画面へ戻る' })).toBeNull();
});

test('招待コードが無いときは、その文を出し、作るボタンがある', () => {
    render(<Admin invitationCodes={[]} users={[]} />);

    expect(screen.getByText('まだ使われていない招待コードはありません。')).toBeTruthy();
    expect(screen.getByRole('button', { name: '招待コードを作る' })).toBeTruthy();
});

/** 送った要求の応答に flash が届いたとき（Inertia が送るときに渡した onFlash を呼ぶ）を真似る */
function deliverFlash(status: string) {
    const options = page.post.mock.lastCall?.[1] as
        { onFlash?: (flash: unknown) => void } | undefined;
    expect(options?.onFlash).toBeTypeOf('function');
    act(() => options?.onFlash?.({ status }));
}

// 3-5b2 の一覧の1・2：招待コードを作った後の知らせは、知らせの部品で出し、約5秒で消える
test('招待コードごとにコピーのボタンを出し、作った後の知らせを約5秒出す', () => {
    vi.useFakeTimers();
    render(
        <Admin
            invitationCodes={[
                { code: 'abcdefgh1234', createdAt: '2026-11-28' },
                { code: 'zyxwvuts9876', createdAt: '2026-11-27' },
            ]}
            users={[]}
        />,
    );

    expect(screen.getByText('abcdefgh1234')).toBeTruthy();
    expect(screen.getAllByRole('button', { name: '招待コードをコピー' })).toHaveLength(2);

    const status = document.querySelector('[data-slot="status-message"]');
    expect(status?.getAttribute('role')).toBe('status');
    expect(status?.textContent).toBe('');
    fireEvent.click(screen.getByRole('button', { name: '招待コードを作る' }));
    deliverFlash('招待コードを作りました。');
    expect(status?.textContent).toBe('招待コードを作りました。');

    act(() => vi.advanceTimersByTime(STATUS_MESSAGE_MS - 1));
    expect(status?.textContent).toBe('招待コードを作りました。');
    act(() => vi.advanceTimersByTime(1));
    expect(status?.textContent).toBe('');
    vi.useRealTimers();
});

test('利用者の一覧は、列の見出しと値を日本語で出す', () => {
    render(
        <Admin invitationCodes={[]} users={[userRow({ isAdmin: true, hasRecoveryCode: false })]} />,
    );

    const headers = screen.getAllByRole('columnheader').map((cell) => cell.textContent);
    expect(headers).toEqual([
        'ログインID',
        '表示の名前',
        '管理者',
        '回復コード',
        '使った招待コード',
        '登録日',
        'パスワード',
    ]);
    const row = screen.getAllByRole('row')[1];
    expect(
        within(row)
            .getAllByRole('cell')
            .map((cell) => cell.textContent),
    ).toEqual(['taro', '太郎', '管理者', '無', '-', '2026-11-28', '-']);
});

// 3-3c の一覧の1・6（画面の側）
// 3-5b1 の一覧の9：確かめの窓
test('管理者でない利用者の行にだけ「仮のパスワードを出す」ボタンがあり、確かめの窓の後に送る', () => {
    render(
        <Admin
            invitationCodes={[]}
            users={[userRow({ loginId: 'boss', isAdmin: true }), userRow({ loginId: 'taro' })]}
        />,
    );

    const buttons = screen.getAllByRole('button', { name: '仮のパスワードを出す' });
    expect(buttons).toHaveLength(1);
    expect(within(screen.getAllByRole('row')[1]).queryByRole('button')).toBeNull();

    // 確かめの窓で「やめる」なら送らない
    fireEvent.click(buttons[0]);
    const dialog = screen.getByRole('alertdialog', {
        name: 'taro さんに仮のパスワードを出しますか？',
    });
    expect(dialog.textContent).toContain(
        '今のパスワードと回復コードは使えなくなり、taro さんの全部の端末のログインが切れます。',
    );
    fireEvent.click(within(dialog).getByRole('button', { name: 'やめる' }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(page.post).not.toHaveBeenCalled();

    // 窓の進むボタンは「発行する」（開くボタンの「仮のパスワードを出す」とは別の、短い動詞）
    fireEvent.click(buttons[0]);
    const confirmDialog = screen.getByRole('alertdialog');
    expect(
        within(confirmDialog)
            .getAllByRole('button')
            .map((button) => button.textContent),
    ).toEqual(['やめる', '発行する']);
    // 「発行する」なら、その利用者の発行を送る
    fireEvent.click(within(confirmDialog).getByRole('button', { name: '発行する' }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(page.post).toHaveBeenCalledTimes(1);
    expect(page.post.mock.calls[0]?.[0]).toBe('/admin/users/taro/temporary-password');
});

// 利用者の表は折り返さず、狭いときは入れ物の中で横に動く
test('利用者の表は、見出しとセルを折り返さず（whitespace-nowrap）、横に動く入れ物（overflow-x-auto）の中にある', () => {
    render(<Admin invitationCodes={[]} users={[userRow({ loginId: 'taro' })]} />);

    const table = screen.getByRole('table');
    expect(table.className.split(' ')).toContain('whitespace-nowrap');
    expect(table.parentElement?.className.split(' ')).toContain('overflow-x-auto');
});

// 見出しの行だけ薄い地
test('利用者の表は、見出しの行だけが薄い地（bg-muted）で、値の行には地が無い', () => {
    render(
        <Admin
            invitationCodes={[]}
            users={[userRow({ loginId: 'boss', isAdmin: true }), userRow({ loginId: 'taro' })]}
        />,
    );

    const [headerRow, ...valueRows] = screen.getAllByRole('row');
    expect(headerRow?.className.split(' ')).toContain('bg-muted');
    expect(valueRows).toHaveLength(2);
    for (const row of valueRows) {
        expect(row.className.split(' ').filter((name) => name.startsWith('bg-'))).toEqual([]);
    }
});

function buttonDisabled(name: string) {
    return screen.getByRole<HTMLButtonElement>('button', { name }).disabled;
}

// 3-3c の一覧の5（画面の側。送っている間は押せない）
// 3-5b4 の一覧の7・9：招待コードを作っている間は、仮のパスワードを出すボタンも押せず、終われば戻る
test('招待コードを作っている間は、招待コードを作るボタンも仮のパスワードを出すボタンも押せず、送り終わると押せる', () => {
    // 送ると、本物の Inertia と同じく送信の始まりの知らせを出す
    let sending: Record<string, unknown> = {};
    page.post.mockImplementation((url: string) => {
        sending = startVisit({ url, method: 'post' });
    });
    render(<Admin invitationCodes={[]} users={[userRow()]} />);

    fireEvent.click(screen.getByRole('button', { name: '招待コードを作る' }));
    expect(page.post.mock.calls[0]?.[0]).toBe('/admin/invitation-codes');
    expect(buttonDisabled('招待コードを作る')).toBe(true);
    expect(buttonDisabled('仮のパスワードを出す')).toBe(true);

    finishVisit(sending);
    expect(buttonDisabled('招待コードを作る')).toBe(false);
    expect(buttonDisabled('仮のパスワードを出す')).toBe(false);
});

// 3-5b4 の一覧の7（逆の向き）
test('仮のパスワードを出している間は、招待コードを作るボタンが押せない', () => {
    page.post.mockImplementation((url: string) => {
        startVisit({ url, method: 'post' });
    });
    render(<Admin invitationCodes={[]} users={[userRow()]} />);

    fireEvent.click(screen.getByRole('button', { name: '仮のパスワードを出す' }));
    fireEvent.click(
        within(screen.getByRole('alertdialog')).getByRole('button', { name: '発行する' }),
    );
    expect(page.post).toHaveBeenCalledTimes(1);
    expect(buttonDisabled('招待コードを作る')).toBe(true);
    expect(buttonDisabled('仮のパスワードを出す')).toBe(true);
});

// 3-5b4 の一覧の4・3：招待コードを作るボタンは頭の行で見出しの右、見出しの下はすぐ知らせと一覧
test('招待コードの区画は、頭の行に見出しと「招待コードを作る」が並び、その下に知らせと一覧が来る', () => {
    render(<Admin invitationCodes={[{ code: 'abcd1234', createdAt: '2026-12-25' }]} users={[]} />);
    fireEvent.click(screen.getByRole('button', { name: '招待コードを作る' }));
    deliverFlash('招待コードを作りました。');

    const region = screen.getByRole('region', { name: 'まだ使われていない招待コード' });
    const heading = within(region).getByRole('heading', { level: 2 });
    const headRow = heading.parentElement;
    expect(Array.from(headRow?.children ?? []).map((child) => child.textContent)).toEqual([
        'まだ使われていない招待コード',
        '招待コードを作る',
    ]);
    expect(headRow?.nextElementSibling?.textContent).toBe('招待コードを作りました。');
    expect(headRow?.nextElementSibling?.nextElementSibling?.tagName).toBe('UL');

    // 利用者の区画も、区画の部品を使う
    const users = screen.getByRole('region', { name: '利用者' });
    expect(within(users).getByRole('heading', { level: 2 }).className.split(' ')).toEqual([
        'text-section-title',
        'font-semibold',
    ]);
    expect(screen.getAllByRole('region')).toHaveLength(2);
});

// 3-3c の一覧の1（画面の側）
test('発行の直後は、仮のパスワードを区切らずに等幅で見せ、コピーのボタンと注意を添える', () => {
    page.flash = { temporaryPassword: { loginId: 'taro', value: 'abcd1234efgh5678' } };
    render(<Admin invitationCodes={[]} users={[userRow()]} />);

    // 値の枠の中に値があり、すぐ右にコピーのボタンがある
    const value = screen.getByText('abcd1234efgh5678');
    expect(value.className).toContain('font-mono');
    expect(value.nextElementSibling?.querySelector('button')).toBe(
        screen.getByRole('button', { name: '仮のパスワードをコピー' }),
    );
    expect(screen.getByText('taro さんの仮のパスワード')).toBeTruthy();
    expect(screen.getByText(/この値は二度と表示されません。/)).toBeTruthy();
    expect(screen.getAllByRole('button', { name: '仮のパスワードをコピー' })).toHaveLength(1);
});

test('flash に仮のパスワードが無ければ（読み込み直したとき）、値を出さない', () => {
    render(<Admin invitationCodes={[]} users={[userRow()]} />);

    expect(screen.queryByRole('button', { name: '仮のパスワードをコピー' })).toBeNull();
});

// 3-3c の一覧の9（画面の側）
test('変更待ちの利用者は、パスワードの列に「変更待ち（発行の日時）」を出す', () => {
    // ブラウザの時間帯で見せるので、期待する文字も同じ時間帯で作る
    const iso = '2026-12-08T05:30:00+00:00';
    const date = new Date(iso);
    const pad = (n: number) => String(n).padStart(2, '0');
    const expected = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;

    render(<Admin invitationCodes={[]} users={[userRow({ temporaryPasswordIssuedAt: iso })]} />);

    expect(screen.getByText(`変更待ち（${expected}）`)).toBeTruthy();
});
