import type { ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

type IconButtonProps = {
    /** 読み上げの名前。「対象＋動詞」（例「共有IDをコピー」）。アイコンだけでは何のボタンか分からないので必ず渡す */
    label: string;
    /** 浮かぶ説明。短い動詞（例「コピー」） */
    tooltip: string;
    /** アイコン（lucide の部品）。読み上げには label を使う */
    icon: ReactNode;
    onClick: () => void;
    /** 操作する相手の要素の id（aria-controls に渡る）。例：パスワードの目のボタンが指す入力欄の id */
    controlsId?: string;
};

/**
 * アイコンだけのボタン。決まり：
 * - 読み上げの名前は「対象＋動詞」（aria-label）、浮かぶ説明は短い動詞
 * - 大きさは icon の段（40px。ふつうのボタンの高さと同じ）、形は ghost
 * - 浮かぶ説明は、マウスを乗せたとき（約200ms 後）とキーボードで移ったとき（すぐ）に出る（触る画面では出ない）。Esc で閉じる
 *
 * 浮かぶ説明の決まり（待ち時間）を持つ TooltipProvider は、この部品の中に置く。待ち時間は TooltipProvider の
 * 既定（ui/tooltip.tsx の TOOLTIP_DELAY_MS）に任せて渡さない。浮かぶ説明を使うのはこの部品とアバターの器
 * （avatar-menu.tsx。自分の中に置く）だけで、ページや外枠に置かなくても、どの画面でもテストでも同じ待ち時間で動くため
 */
export function IconButton({ label, tooltip, icon, onClick, controlsId }: IconButtonProps) {
    return (
        <TooltipProvider>
            <Tooltip>
                <TooltipTrigger asChild>
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={label}
                        aria-controls={controlsId}
                        onClick={onClick}
                    >
                        {icon}
                    </Button>
                </TooltipTrigger>
                <TooltipContent>{tooltip}</TooltipContent>
            </Tooltip>
        </TooltipProvider>
    );
}
