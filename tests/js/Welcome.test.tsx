import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';

import { GuestLayout } from '@/layouts';
import Welcome from '@/pages/Welcome';

vi.mock('@inertiajs/react', () => ({
    usePage: () => ({ props: { auth: { user: null } } }),
    Link: ({ href, children }: { href: string; children: React.ReactNode }) => (
        <a href={href}>{children}</a>
    ),
}));

afterEach(() => {
    cleanup();
});

test('玄関の箱の中の見出しは「ようこそ」', () => {
    render(<Welcome />);

    expect(screen.getByRole('heading', { level: 1, name: 'ようこそ' })).toBeTruthy();
});

test('外枠に入れると、外枠の「ReLite」は残り、見出しは「ようこそ」の1つだけ', () => {
    render(
        <GuestLayout>
            <Welcome />
        </GuestLayout>,
    );

    expect(screen.getAllByText('ReLite')).toHaveLength(1);
    expect(screen.getAllByRole('heading', { level: 1 }).map((h) => h.textContent)).toEqual([
        'ようこそ',
    ]);
});
