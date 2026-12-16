import { Link, router } from '@inertiajs/react';
import { DropdownMenu } from 'radix-ui';

import { Avatar } from '@/components/avatar';

type AvatarMenuProps = {
    /** 表示の名前（器の頭の1文字に使う） */
    name: string;
    /** 管理者の画面の項目を出すか。サーバーは管理者にだけ true を渡す（管理者でない人には値そのものが渡らない） */
    canOpenAdmin?: boolean;
};

const ITEM_CLASS =
    'block w-full cursor-pointer rounded-sm px-3 py-2 text-left text-sm outline-none data-[highlighted]:bg-gray-100';

/**
 * アバターの器を押すと開く小さなメニュー（プロフィール・管理者の画面・ログアウト）。
 * 開け閉め・キーボードでの操作・読み上げへの伝え方（aria-expanded・role="menu"）・Escape とメニューの外で閉じることは、
 * Radix の DropdownMenu に任せる。今はログインの後の画面だけに置く（全部の画面の共通のヘッダーに載せるのは 3-5）
 */
export function AvatarMenu({ name, canOpenAdmin = false }: AvatarMenuProps) {
    return (
        <DropdownMenu.Root modal={false}>
            <DropdownMenu.Trigger
                aria-label="アカウントのメニュー"
                className="rounded-full focus-visible:ring-2 focus-visible:ring-gray-400 focus-visible:outline-none"
            >
                <Avatar name={name} />
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
                <DropdownMenu.Content
                    align="end"
                    sideOffset={6}
                    className="z-50 min-w-40 rounded-md border bg-white p-1 shadow-md"
                >
                    <DropdownMenu.Item asChild className={ITEM_CLASS}>
                        <Link href="/profile">プロフィール</Link>
                    </DropdownMenu.Item>
                    {canOpenAdmin && (
                        <DropdownMenu.Item asChild className={ITEM_CLASS}>
                            <Link href="/admin">管理者の画面</Link>
                        </DropdownMenu.Item>
                    )}
                    <DropdownMenu.Separator className="my-1 h-px bg-gray-200" />
                    {/* ログアウトは今までと同じ POST。項目を選ぶと（押す・Enter）送る */}
                    <DropdownMenu.Item
                        className={ITEM_CLASS}
                        onSelect={() => router.post('/logout')}
                    >
                        ログアウト
                    </DropdownMenu.Item>
                </DropdownMenu.Content>
            </DropdownMenu.Portal>
        </DropdownMenu.Root>
    );
}
