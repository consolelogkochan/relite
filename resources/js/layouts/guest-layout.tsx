import type { ReactNode } from 'react';

import { BrandMark } from '@/layouts/brand-mark';

/**
 * ログインの前の外枠（ログイン・登録・再設定・回復コード・強制の変更・玄関）。印と「ReLite」の下に白い箱を置く。
 * ヘッダーもアバターのメニューも置かない。「ReLite」はリンクにしない
 * （強制の変更の画面で、押しても関所に戻されるだけの入口を作らないため）
 */
export function GuestLayout({ children }: { children?: ReactNode }) {
    return (
        <div className="flex min-h-screen flex-col items-center gap-6 px-4 py-18">
            <div className="flex items-center gap-3 text-guest-brand font-bold">
                <BrandMark className="size-8" />
                ReLite
            </div>
            <main className="flex w-full max-w-panel flex-col gap-6 rounded-panel border bg-card p-7.5 shadow-panel">
                {children}
            </main>
        </div>
    );
}
