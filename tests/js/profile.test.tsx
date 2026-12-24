import * as inertia from '@inertiajs/react';
import { router } from '@inertiajs/react';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, test, vi, type MockInstance } from 'vitest';

import { PasswordChangeForm } from '@/components/password-change-form';
import { STATUS_MESSAGE_MS } from '@/components/status-message';
import Profile from '@/pages/Profile';

const page = vi.hoisted(() => ({
    flash: {} as Record<string, unknown>,
    /** true なら、どのフォームも「送っている間」にする */
    processing: false,
}));

// usePage だけを差し替える（useForm と router は本物。送ると router.visit が呼ばれる）
vi.mock('@inertiajs/react', async (importOriginal) => {
    const actual = await importOriginal<typeof inertia>();

    return {
        ...actual,
        usePage: () => ({ flash: page.flash, props: { auth: { user: { name: '太郎' } } } }),
        useForm: (...args: Parameters<typeof actual.useForm>) => {
            const form = actual.useForm(...args);

            return page.processing ? { ...form, processing: true } : form;
        },
        Link: ({ href, children }: { href: string; children: React.ReactNode }) => (
            <a href={href}>{children}</a>
        ),
    };
});

afterEach(() => {
    cleanup();
    page.flash = {};
    page.processing = false;
    vi.restoreAllMocks();
});

/** 共有ID を作り直すボタンを押し、確かめの窓で「作り直す」を選ぶ */
function regenerateThroughDialog() {
    fireEvent.click(screen.getByRole('button', { name: '共有IDを作り直す' }));
    fireEvent.click(
        within(screen.getByRole('alertdialog')).getByRole('button', { name: '作り直す' }),
    );
}

function renderProfile() {
    render(<Profile loginId="taro" shareId="abcdef123456" requiresCurrentPassword />);
}

// 一覧の2・6（画面の側）
test('プロフィールの画面に、ログインID・表示の名前・共有ID と写しのボタンがある', () => {
    renderProfile();

    expect(screen.getByLabelText('ログインID').textContent).toBe('taro');
    expect(screen.getByLabelText<HTMLInputElement>('表示の名前（50文字まで）').value).toBe('太郎');
    expect(screen.getByLabelText('共有ID').textContent).toBe('abcdef123456');
    expect(screen.getByRole('button', { name: '写す' })).toBeTruthy();
    // 3-5a で、戻る入口は外枠のヘッダーの「ReLite」に移した（tests/js/layouts.test.tsx）
    expect(screen.queryByRole('link', { name: 'ログインの後の画面へ戻る' })).toBeNull();
});

/** 送った要求の応答に flash が届いたとき（Inertia が送るときに渡した onFlash を呼ぶ）を真似る */
function deliverFlash(visit: MockInstance<typeof router.visit>, status: string) {
    const options = visit.mock.lastCall?.[1] as { onFlash?: (flash: unknown) => void } | undefined;
    expect(options?.onFlash).toBeTypeOf('function');
    act(() => options?.onFlash?.({ status }));
}

// 一覧の21（名前の変更）
test('名前の変更の知らせは、届くたびに出し直し、約5秒で消える', () => {
    vi.useFakeTimers();
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => {});
    renderProfile();
    const status = screen.getByText(
        (_, element) => element?.getAttribute('role') === 'status' && element.tagName === 'P',
    );
    expect(status.textContent).toBe('');

    fireEvent.click(screen.getByRole('button', { name: '名前を変える' }));
    deliverFlash(visit, '表示の名前を変えました。');
    expect(status.textContent).toBe('表示の名前を変えました。');
    const first = status.firstElementChild;

    // 同じ文が続けて届いても、表示の要素を作り直す（読み上げに、もう一度伝わる）
    act(() => vi.advanceTimersByTime(3000));
    fireEvent.click(screen.getByRole('button', { name: '名前を変える' }));
    deliverFlash(visit, '表示の名前を変えました。');
    expect(status.firstElementChild).not.toBe(first);

    act(() => vi.advanceTimersByTime(STATUS_MESSAGE_MS - 1));
    expect(status.textContent).toBe('表示の名前を変えました。');
    act(() => vi.advanceTimersByTime(1));
    expect(status.textContent).toBe('');
    expect(STATUS_MESSAGE_MS).toBe(5000);
    vi.useRealTimers();
});

// 一覧の21（共有ID の作り直し）
test('共有ID の作り直しの知らせも、届くたびに出し直し、約5秒で消える', () => {
    vi.useFakeTimers();
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => {});
    renderProfile();
    const status = screen.getByText(
        (_, element) => element?.getAttribute('role') === 'status' && element.tagName === 'P',
    );

    regenerateThroughDialog();
    deliverFlash(visit, '共有IDを作り直しました。前の共有IDは、もう使えません。');
    const first = status.firstElementChild;
    expect(status.textContent).toBe('共有IDを作り直しました。前の共有IDは、もう使えません。');

    regenerateThroughDialog();
    deliverFlash(visit, '共有IDを作り直しました。前の共有IDは、もう使えません。');
    expect(status.firstElementChild).not.toBe(first);

    act(() => vi.advanceTimersByTime(STATUS_MESSAGE_MS));
    expect(status.textContent).toBe('');
    vi.useRealTimers();
});

// 一覧の27
test('プロフィールの画面の上に、今のアバター（頭の1文字の大きい器）が表示だけで出る', () => {
    renderProfile();

    const avatar = document.querySelector('[data-size="lg"]');
    expect(avatar?.textContent).toBe('太');
    expect(avatar?.getAttribute('aria-hidden')).toBe('true');
    // リンクでもボタンでもない（包む要素も含めて）
    expect(avatar?.closest('a, button')).toBeNull();
    expect(screen.queryByRole('link', { name: /アバター/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /アバター/ })).toBeNull();
});

// 一覧の3（画面の側）
test('名前を変えるボタンで、PUT /profile/name に新しい名前を送る', () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => {});
    renderProfile();

    fireEvent.change(screen.getByLabelText('表示の名前（50文字まで）'), {
        target: { value: '花子' },
    });
    fireEvent.click(screen.getByRole('button', { name: '名前を変える' }));

    expect(visit).toHaveBeenCalledTimes(1);
    expect(visit.mock.calls[0]?.[0]).toBe('/profile/name');
    expect(visit.mock.calls[0]?.[1]).toMatchObject({ method: 'put', data: { name: '花子' } });
});

// 一覧の5（画面の側。確かめの1問）。3-5b1 の一覧の6・7・8：確かめの窓
test('共有ID を作り直すボタンは確かめの窓を開き、「作り直す」のときだけ送り、「やめる」では送らない', () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => {});
    renderProfile();
    const button = screen.getByRole('button', { name: '共有IDを作り直す' });

    fireEvent.click(button);
    const dialog = screen.getByRole('alertdialog', { name: '共有IDを作り直しますか？' });
    expect(dialog.textContent).toContain('今の共有IDは使えなくなります。');
    expect(document.activeElement).toBe(within(dialog).getByRole('button', { name: 'やめる' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'やめる' }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(visit).not.toHaveBeenCalled();

    regenerateThroughDialog();
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(visit).toHaveBeenCalledTimes(1);
    expect(visit.mock.calls[0]?.[0]).toBe('/profile/share-id');
    expect(visit.mock.calls[0]?.[1]).toMatchObject({ method: 'post' });
});

// 3-5b1 の一覧の12
test('共有ID を作り直すボタンは主の色（variant の既定）', () => {
    renderProfile();

    expect(
        screen.getByRole('button', { name: '共有IDを作り直す' }).getAttribute('data-variant'),
    ).toBe('default');
});

// 一覧の7・14・15（画面の側）
test('プロフィールの画面のパスワードの変更は、今のパスワードの欄と注意書きがあり、PUT /password/change に送る', () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => {});
    renderProfile();

    expect(screen.getByLabelText<HTMLInputElement>('今のパスワード').type).toBe('password');
    expect(screen.getByLabelText('新しいパスワード（8文字以上）')).toBeTruthy();
    expect(screen.getByLabelText('新しいパスワード（確認）')).toBeTruthy();
    expect(screen.getByText(/回復コードも新しく作り直します/)).toBeTruthy();
    expect(screen.getByText(/全部の端末からログアウトする/)).toBeTruthy();

    fireEvent.change(screen.getByLabelText('今のパスワード'), { target: { value: 'old' } });
    fireEvent.click(screen.getByRole('button', { name: '変える' }));

    expect(visit).toHaveBeenCalledTimes(1);
    expect(visit.mock.calls[0]?.[0]).toBe('/password/change');
    expect(visit.mock.calls[0]?.[1]).toMatchObject({
        method: 'put',
        data: { current_password: 'old' },
    });
});

// 一覧の11（画面の側）
test('変える部品は、今のパスワードを尋ねないときは欄も注意書きも出さない', () => {
    render(<PasswordChangeForm requiresCurrentPassword={false} />);

    expect(screen.queryByLabelText('今のパスワード')).toBeNull();
    expect(screen.queryByText(/回復コードも新しく作り直します/)).toBeNull();
    expect(screen.getByLabelText('新しいパスワード（8文字以上）')).toBeTruthy();
});

// 一覧の19（画面の側）
test('プロフィールの欄で、変換中の Enter では送らず、ふつうの Enter では送る', () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => {});
    renderProfile();

    for (const [label, url] of [
        ['表示の名前（50文字まで）', '/profile/name'],
        ['今のパスワード', '/password/change'],
    ] as const) {
        visit.mockClear();
        const input = screen.getByLabelText(label);

        fireEvent.keyDown(input, { key: 'Enter', isComposing: true });
        expect(visit).not.toHaveBeenCalled();

        fireEvent.keyDown(input, { key: 'Enter' });
        expect(visit).toHaveBeenCalledTimes(1);
        expect(visit.mock.calls[0]?.[0]).toBe(url);
    }
});

// 一覧の20（画面の側）
test('送っている間は、名前の変更・共有ID の作り直し・パスワードの変更のボタンを押せない', () => {
    page.processing = true;
    renderProfile();

    for (const name of ['名前を変える', '共有IDを作り直す', '変える']) {
        expect(screen.getByRole<HTMLButtonElement>('button', { name }).disabled).toBe(true);
    }
});
