import * as inertia from '@inertiajs/react';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { ComponentType, ReactElement } from 'react';
import { afterEach, beforeAll, expect, test, vi } from 'vitest';

import { AuthenticatedLayout, GuestLayout, layoutFor, PAGE_LAYOUTS } from '@/layouts';
import Admin from '@/pages/Admin';
import Dashboard from '@/pages/Dashboard';
import Login from '@/pages/Login';
import PasswordChange from '@/pages/PasswordChange';
import PasswordReset from '@/pages/PasswordReset';
import Profile from '@/pages/Profile';
import RecoveryCode from '@/pages/RecoveryCode';
import Register from '@/pages/Register';
import Welcome from '@/pages/Welcome';

import { INPUT_HINTS } from './support/input-hints';

const page = vi.hoisted(() => ({
    user: { name: '太郎' } as { name: string } | null,
    canOpenAdmin: false,
}));

// usePage だけを差し替える（Link と useForm は本物）
vi.mock('@inertiajs/react', async (importOriginal) => {
    const actual = await importOriginal<typeof inertia>();

    return {
        ...actual,
        usePage: () => ({
            flash: {},
            props: {
                auth: { user: page.user },
                inputHints: INPUT_HINTS,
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
    page.user = { name: '太郎' };
    page.canOpenAdmin = false;
});

/** app.tsx の既定の外枠と同じ選び方（layoutFor）で、ページを外枠に入れて描く */
function renderPage(name: string, element: ReactElement) {
    const Layout: ComponentType<{ children?: React.ReactNode }> = layoutFor(name);

    return render(<Layout>{element}</Layout>);
}

const AUTHENTICATED_PAGES: [string, ReactElement][] = [
    ['Dashboard', <Dashboard />],
    ['Profile', <Profile loginId="taro" shareId="abcdef123456" requiresCurrentPassword />],
    ['Admin', <Admin invitationCodes={[]} users={[]} />],
];

const GUEST_PAGES: [string, ReactElement][] = [
    ['Welcome', <Welcome />],
    ['Login', <Login status={null} />],
    ['Register', <Register />],
    ['PasswordReset', <PasswordReset />],
    ['RecoveryCode', <RecoveryCode next={{ href: '/dashboard', label: '続ける' }} />],
    ['PasswordChange', <PasswordChange />],
];

function openMenu() {
    const trigger = screen.getByRole('button', { name: 'アカウントのメニュー' });
    trigger.focus();
    fireEvent.keyDown(trigger, { key: 'Enter' });
}

// 3-5a の一覧の1・2：振り分けの表に、resources/js/pages の全部のページが載っている
test('全部のページが、振り分けの表のどちらかの外枠に載っている', () => {
    const files = Object.keys(import.meta.glob('/resources/js/pages/*.tsx'));
    const names = files.map((file) => file.replace(/^.*\/(\w+)\.tsx$/, '$1')).sort();

    expect(names).toHaveLength(9);
    expect(Object.keys(PAGE_LAYOUTS).sort()).toEqual(names);
    expect([...AUTHENTICATED_PAGES, ...GUEST_PAGES].map(([name]) => name).sort()).toEqual(names);
});

// 3-5a の一覧の1
test.each(AUTHENTICATED_PAGES)(
    '%s は、ログインの後の外枠に乗り、共通のヘッダーが出る',
    (name, element) => {
        expect(layoutFor(name)).toBe(AuthenticatedLayout);
        renderPage(name, element);

        const header = screen.getByRole('banner');
        expect(within(header).getByRole('link', { name: 'ReLite' }).getAttribute('href')).toBe(
            '/dashboard',
        );
        expect(within(header).getByText('太郎')).toBeTruthy();
        expect(within(header).getByRole('button', { name: 'アカウントのメニュー' })).toBeTruthy();
        // 3-5c の一覧の1：表示の切り替えのボタンは、ログインの後のヘッダーにある
        expect(within(header).getByRole('button', { name: '暗い表示にする' })).toBeTruthy();
        // ページの見出しは、中身（main）の頭に1つ
        const main = screen.getByRole('main');
        expect(within(main).getAllByRole('heading', { level: 1 })).toHaveLength(1);
    },
);

// 3-5a の一覧の1・判断16
test('ダッシュボードの見出しは「ダッシュボード」', () => {
    renderPage('Dashboard', <Dashboard />);

    expect(screen.getByRole('heading', { level: 1, name: 'ダッシュボード' })).toBeTruthy();
});

// 3-5a の一覧の2
test.each(GUEST_PAGES)(
    '%s は、ログインの前の外枠に乗り、ヘッダーもメニューも出ない',
    (name, element) => {
        page.user = null;
        expect(layoutFor(name)).toBe(GuestLayout);
        renderPage(name, element);

        expect(screen.queryByRole('banner')).toBeNull();
        expect(screen.queryByRole('button', { name: 'アカウントのメニュー' })).toBeNull();
        // 3-5c：ログインの前の画面には、表示の切り替えのボタンを置かない（ログインの前の外枠に置き場所が無いため）
        expect(screen.queryByRole('button', { name: /表示にする$/ })).toBeNull();
        // 「ReLite」はリンクにしない
        expect(screen.queryByRole('link', { name: 'ReLite' })).toBeNull();
        expect(screen.getByRole('main')).toBeTruthy();
    },
);

// 3-5a の一覧の3：強制の変更の画面は、ログインしていて管理者の値が届いても、メニューを出さない
test('強制の変更の画面には、ログインしていてもアバターのメニューが出ない', () => {
    page.user = { name: '太郎' };
    page.canOpenAdmin = true;
    renderPage('PasswordChange', <PasswordChange />);

    expect(screen.queryByRole('button', { name: 'アカウントのメニュー' })).toBeNull();
    expect(screen.queryByText('太郎')).toBeNull();
    expect(screen.queryByRole('link', { name: '管理者の画面' })).toBeNull();
    // 出口はページのログアウトだけ
    expect(screen.getByRole('button', { name: 'ログアウト' })).toBeTruthy();
});

// 表に無い名前は、ログインの前の外枠に倒す（メニューを出さないほう）
test('振り分けの表に無い名前は、ログインの前の外枠になる', () => {
    expect(layoutFor('NotListed')).toBe(GuestLayout);
    expect(layoutFor('constructor')).toBe(GuestLayout);
});

// 3-5a の一覧の4（画面の側）
test.each(AUTHENTICATED_PAGES)(
    '管理者には、%s でもメニューに「管理者の画面」が出る',
    (name, element) => {
        page.canOpenAdmin = true;
        renderPage(name, element);
        openMenu();

        expect(screen.getByRole('menuitem', { name: '管理者の画面' }).getAttribute('href')).toBe(
            '/admin',
        );
    },
);

// 3-5a の一覧の5（画面の側。サーバーの側は tests/Feature/AdminPageTest.php）
test.each(AUTHENTICATED_PAGES)(
    '管理者でない人には、%s のメニューに「管理者の画面」が出ない',
    (name, element) => {
        renderPage(name, element);
        openMenu();

        expect(screen.getByRole('menuitem', { name: 'プロフィール' })).toBeTruthy();
        expect(screen.queryByRole('menuitem', { name: '管理者の画面' })).toBeNull();
    },
);
