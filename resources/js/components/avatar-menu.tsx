import { Link, router } from '@inertiajs/react';
import { DropdownMenu } from 'radix-ui';
import { useState } from 'react';

import { Avatar } from '@/components/avatar';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

type AvatarMenuProps = {
    /** 表示の名前（器の頭の1文字に使う） */
    name: string;
    /** 管理者の画面の項目を出すか。サーバーは管理者にだけ共有データの canOpenAdmin を渡す（管理者でない人には値そのものが渡らない） */
    canOpenAdmin?: boolean;
};

const ITEM_CLASS =
    'block w-full cursor-pointer rounded-sm px-3 py-2 text-left text-sm data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground';

/**
 * アバターの器を押すと開く小さなメニュー（プロフィール・管理者の画面・ログアウト）。
 * 開け閉め・キーボードでの操作・読み上げへの伝え方（aria-expanded・role="menu"）・Escape とメニューの外で閉じることは、
 * Radix の DropdownMenu に任せる。ログインの後の外枠（AuthenticatedLayout）の共通のヘッダーに置く
 *
 * 器は文字の無いボタン（狭い画面では名前も隠れる）なので、浮かぶ説明「アカウント」を付ける（3-5c）。
 * 出方は IconButton と同じ（マウスを乗せて TooltipProvider の既定の待ち時間の後、キーボードで移るとすぐ）。
 * 重ね方：浮かぶ説明の Trigger とメニューの Trigger を asChild で重ね、1つの button にする（読み上げで
 * ボタンが2つに分かれず、フォーカスの止まる所も1つ）。メニューが開いている間は、浮かぶ説明を出さない
 * （メニューの上に重なって項目を隠さないため）。出す・閉じるの決め方（押したとき・フォーカスが外れたときに
 * 閉じるなど）は Radix の浮かぶ説明に任せ、メニューが開いているかだけをここで重ねる
 */
export function AvatarMenu({ name, canOpenAdmin = false }: AvatarMenuProps) {
    const [menuOpen, setMenuOpen] = useState(false);
    const [tooltipOpen, setTooltipOpen] = useState(false);

    return (
        <DropdownMenu.Root modal={false} open={menuOpen} onOpenChange={setMenuOpen}>
            <TooltipProvider>
                <Tooltip open={tooltipOpen && !menuOpen} onOpenChange={setTooltipOpen}>
                    <TooltipTrigger asChild>
                        <DropdownMenu.Trigger
                            aria-label="アカウントのメニュー"
                            className="rounded-full"
                        >
                            <Avatar name={name} />
                        </DropdownMenu.Trigger>
                    </TooltipTrigger>
                    <TooltipContent>アカウント</TooltipContent>
                </Tooltip>
            </TooltipProvider>
            <DropdownMenu.Portal>
                <DropdownMenu.Content
                    align="end"
                    sideOffset={6}
                    className="z-50 min-w-40 rounded-lg border bg-popover p-1 text-popover-foreground"
                >
                    <DropdownMenu.Item asChild className={ITEM_CLASS}>
                        <Link href="/profile">プロフィール</Link>
                    </DropdownMenu.Item>
                    {canOpenAdmin && (
                        <DropdownMenu.Item asChild className={ITEM_CLASS}>
                            <Link href="/admin">管理者の画面</Link>
                        </DropdownMenu.Item>
                    )}
                    <DropdownMenu.Separator className="my-1 h-px bg-border" />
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
