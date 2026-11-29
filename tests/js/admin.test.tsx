import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';

import Admin from '@/pages/Admin';
import Dashboard from '@/pages/Dashboard';

const page = vi.hoisted(() => ({ flash: {} as Record<string, unknown> }));

vi.mock('@inertiajs/react', () => ({
    usePage: () => ({ flash: page.flash, props: { auth: { user: { name: '太郎' } } } }),
    useForm: () => ({ post: vi.fn(), processing: false }),
    Link: ({ href, children }: { href: string; children: React.ReactNode }) => (
        <a href={href}>{children}</a>
    ),
}));

afterEach(() => {
    cleanup();
    page.flash = {};
});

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
        <Admin
            invitationCodes={[]}
            users={[
                {
                    loginId: 'taro',
                    name: '太郎',
                    isAdmin: true,
                    hasRecoveryCode: false,
                    invitationCode: null,
                    createdAt: '2026-11-28',
                },
            ]}
        />,
    );

    const headers = screen.getAllByRole('columnheader').map((cell) => cell.textContent);
    expect(headers).toEqual([
        'ログインID',
        '表示の名前',
        '管理者',
        '回復コード',
        '使った招待コード',
        '登録日',
    ]);
    const row = screen.getAllByRole('row')[1];
    expect(
        within(row)
            .getAllByRole('cell')
            .map((cell) => cell.textContent),
    ).toEqual(['taro', '太郎', '管理者', '無', '-', '2026-11-28']);
});
