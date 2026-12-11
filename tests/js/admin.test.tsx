import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';

import Admin from '@/pages/Admin';
import Dashboard from '@/pages/Dashboard';

const page = vi.hoisted(() => ({
    flash: {} as Record<string, unknown>,
    processing: false,
    post: vi.fn(),
}));

vi.mock('@inertiajs/react', () => ({
    usePage: () => ({ flash: page.flash, props: { auth: { user: { name: '太郎' } } } }),
    useForm: () => ({ post: page.post, processing: page.processing }),
    Link: ({ href, children }: { href: string; children: React.ReactNode }) => (
        <a href={href}>{children}</a>
    ),
}));

afterEach(() => {
    cleanup();
    page.flash = {};
    page.processing = false;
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

// 一覧の12（画面の側）
test('ログインの後の画面は、値が届いたときだけ管理者の画面へのリンクを出す', () => {
    render(<Dashboard canOpenAdmin />);
    expect(screen.getByRole('link', { name: '管理者の画面' }).getAttribute('href')).toBe('/admin');
    cleanup();

    render(<Dashboard />);
    expect(screen.queryByRole('link', { name: '管理者の画面' })).toBeNull();
});

// 一覧の17
test('管理者の画面に、ログインの後の画面へ戻る入口がある', () => {
    render(<Admin invitationCodes={[]} users={[]} />);

    expect(
        screen.getByRole('link', { name: 'ログインの後の画面へ戻る' }).getAttribute('href'),
    ).toBe('/dashboard');
});

test('招待コードが無いときは、その文を出し、作るボタンがある', () => {
    render(<Admin invitationCodes={[]} users={[]} />);

    expect(screen.getByText('まだ使われていない招待コードはありません。')).toBeTruthy();
    expect(screen.getByRole('button', { name: '招待コードを作る' })).toBeTruthy();
});

test('招待コードごとに写しのボタンを出し、作った後の文を出す', () => {
    page.flash = { status: '招待コードを作りました。' };
    render(
        <Admin
            invitationCodes={[
                { code: 'abcdefgh1234', createdAt: '2026-11-28' },
                { code: 'zyxwvuts9876', createdAt: '2026-11-27' },
            ]}
            users={[]}
        />,
    );

    expect(screen.getByText('招待コードを作りました。')).toBeTruthy();
    expect(screen.getByText('abcdefgh1234')).toBeTruthy();
    expect(screen.getAllByRole('button', { name: '写す' })).toHaveLength(2);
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
test('管理者でない利用者の行にだけ「仮のパスワードを出す」ボタンがあり、確かめの1問の後に送る', () => {
    render(
        <Admin
            invitationCodes={[]}
            users={[userRow({ loginId: 'boss', isAdmin: true }), userRow({ loginId: 'taro' })]}
        />,
    );

    const buttons = screen.getAllByRole('button', { name: '仮のパスワードを出す' });
    expect(buttons).toHaveLength(1);
    expect(within(screen.getAllByRole('row')[1]).queryByRole('button')).toBeNull();

    // 確かめの1問で「キャンセル」なら送らない
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    fireEvent.click(buttons[0]);
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(confirm.mock.calls[0]?.[0]).toContain('taro さんに仮のパスワードを出しますか？');
    expect(page.post).not.toHaveBeenCalled();

    confirm.mockReturnValue(true);
    fireEvent.click(buttons[0]);
    expect(page.post).toHaveBeenCalledTimes(1);
    expect(page.post.mock.calls[0]?.[0]).toBe('/admin/users/taro/temporary-password');
});

// 3-3c の一覧の5（画面の側。送っている間は押せない）
test('送っている間は、仮のパスワードを出すボタンを押せない', () => {
    page.processing = true;
    render(<Admin invitationCodes={[]} users={[userRow()]} />);

    expect(
        screen.getByRole<HTMLButtonElement>('button', { name: '仮のパスワードを出す' }).disabled,
    ).toBe(true);
});

// 3-3c の一覧の1（画面の側）
test('発行の直後は、仮のパスワードを区切らずに等幅で見せ、写しのボタンと注意を添える', () => {
    page.flash = { temporaryPassword: { loginId: 'taro', value: 'abcd1234efgh5678' } };
    render(<Admin invitationCodes={[]} users={[userRow()]} />);

    const value = screen.getByLabelText('仮のパスワード');
    expect(value.textContent).toBe('abcd1234efgh5678');
    expect(value.className).toContain('font-mono');
    expect(screen.getByText('taro さんの仮のパスワード')).toBeTruthy();
    expect(screen.getByText(/この値は二度と表示されません。/)).toBeTruthy();
    expect(screen.getAllByRole('button', { name: '写す' })).toHaveLength(1);
});

test('flash に仮のパスワードが無ければ（読み込み直したとき）、値を出さない', () => {
    render(<Admin invitationCodes={[]} users={[userRow()]} />);

    expect(screen.queryByLabelText('仮のパスワード')).toBeNull();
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
