import { useState, type ComponentProps } from 'react';
import { flushSync } from 'react-dom';

import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';

type ConfirmDialogProps = {
    /** 見出し（問いの文。窓の読み上げの名前になる） */
    title: string;
    /** 説明（進むと何が起きるか。窓の説明として読み上げる） */
    description: string;
    /** 進むボタンの文字（操作の動詞） */
    confirmLabel: string;
    /** 進むときの処理（窓を閉じてから呼ぶ） */
    onConfirm: () => void;
    /** 窓を開くボタンの文字 */
    triggerLabel: string;
    /**
     * 窓を開くボタンの形（variant）と、押せなくするか（disabled）だけ。
     * 開くボタンの役目（押すと窓を開く・送らない）は部品が決めるので、ページが渡すのは形と止めるかだけにする
     */
    triggerProps?: Pick<ComponentProps<typeof Button>, 'variant' | 'disabled'>;
};

/**
 * 取り消しにくい操作の前の確かめの窓（ブラウザの確かめの画面の代わり）。
 * ボタンの並び（左に「やめる」、右に進む）と初めのフォーカスは、ここで決める（ページは文言と処理だけを渡す）。
 * 初めのフォーカスは「やめる」（最も壊さない操作）。Esc で閉じ、窓の外を押しても閉じない。
 * 閉じると、開いたボタンにフォーカスが戻る。この3つは Radix の AlertDialog の決まり（AlertDialogCancel に移し、
 * 外を押したことは打ち消し、閉じたら Trigger に戻す）
 */
export function ConfirmDialog({
    title,
    description,
    confirmLabel,
    onConfirm,
    triggerLabel,
    triggerProps,
}: ConfirmDialogProps) {
    const [open, setOpen] = useState(false);

    return (
        <AlertDialog open={open} onOpenChange={setOpen}>
            <AlertDialogTrigger asChild>
                <Button type="button" {...triggerProps}>
                    {triggerLabel}
                </Button>
            </AlertDialogTrigger>
            {/* size="sm"：見出しと説明を中央に、ボタンを同じ幅の横並びに（狭い画面でも並びが変わらない） */}
            <AlertDialogContent size="sm">
                <AlertDialogHeader>
                    {/* 見出しは区画の見出しと同じ字（cn が部品の text-base font-medium を上書きする）。
                        見出しと説明は、日本語の文節で折り返す（auto-phrase。効かないブラウザではふつうの折り返し） */}
                    <AlertDialogTitle className="text-section-title font-semibold [word-break:auto-phrase]">
                        {title}
                    </AlertDialogTitle>
                    <AlertDialogDescription className="[word-break:auto-phrase]">
                        {description}
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel>やめる</AlertDialogCancel>
                    <AlertDialogAction
                        onClick={(event) => {
                            // 窓を閉じてから処理を呼ぶ（Radix の閉じ方は使わず、ここで閉じ切る。
                            // flushSync で、閉じた画面を描き終えてから次の行へ進む）
                            event.preventDefault();
                            flushSync(() => setOpen(false));
                            onConfirm();
                        }}
                    >
                        {confirmLabel}
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}
