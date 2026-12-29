import { Link, usePage } from '@inertiajs/react';
import type { ReactNode } from 'react';

import { AvatarMenu } from '@/components/avatar-menu';
import { ThemeToggle } from '@/components/theme-toggle';
import { BrandMark } from '@/layouts/brand-mark';
import type { SharedProps } from '@/types';

/**
 * ログインの後の外枠（ダッシュボード・プロフィール・管理者の画面）。共通のヘッダーと、中身の幅と余白を持つ。
 * ページの中身（h1 から下）は children に入る。
 * 後のボードの画面は、ページの側で `Board.layout = [AuthenticatedLayout, BoardLayout]` のように入れ子に指定し、
 * このヘッダーの下にボードのヘッダーを足す（ページの指定は、app.tsx の既定の外枠より優先される）
 */
export function AuthenticatedLayout({ children }: { children?: ReactNode }) {
    const { auth, canOpenAdmin } = usePage<SharedProps>().props;
    const name = auth.user?.name ?? '';

    return (
        <div className="min-h-screen">
            <header className="border-b bg-card">
                <div className="mx-auto flex h-16 max-w-app items-center justify-between gap-4 px-4 sm:px-6">
                    <Link
                        href="/dashboard"
                        className="flex items-center gap-2.5 rounded-lg text-brand font-bold text-foreground"
                    >
                        <BrandMark className="size-6.5" />
                        ReLite
                    </Link>
                    <div className="flex min-w-0 items-center gap-3">
                        {/* 表示の切り替え（3-5c）。名前とアバターは組なので、その左に置く */}
                        <ThemeToggle />
                        {/* 狭い画面では名前の文字を隠す（器のボタンの読み上げの名前は「アカウントのメニュー」） */}
                        <span className="hidden truncate text-sm text-muted-foreground sm:inline">
                            {name}
                        </span>
                        <AvatarMenu name={name} canOpenAdmin={canOpenAdmin === true} />
                    </div>
                </div>
            </header>
            <main className="mx-auto flex max-w-app flex-col gap-5 px-4 py-9 sm:px-6">
                {children}
            </main>
        </div>
    );
}
