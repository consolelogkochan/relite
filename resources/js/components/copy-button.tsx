import { useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { copyText } from '@/lib/clipboard';

/** 写した結果の表示を出しておく時間（ミリ秒） */
export const COPY_MESSAGE_MS = 2000;

type CopyButtonProps = {
    /** 写す文字 */
    text: string;
};

type Result = {
    ok: boolean;
    /** 押した回数。同じ結果が続いても、表示を出し直す（読み上げにも、もう一度伝える）ために使う */
    count: number;
};

/**
 * 写しのボタン（回復コード・招待コード・仮のパスワードで使う）。
 * 押すたびに「写しました」か「写せませんでした」を出し、約2秒で消す。
 * 表示が残り続けると、2回目に押したときに写せたかを確かめにくいため。
 * 表示の置き場所（role="status"）は初めから置いておき、中身だけを変える（読み上げに伝わる形）
 */
export function CopyButton({ text }: CopyButtonProps) {
    const [result, setResult] = useState<Result | null>(null);
    const timer = useRef<number | undefined>(undefined);

    useEffect(() => () => window.clearTimeout(timer.current), []);

    const copy = async () => {
        const ok = await copyText(text);

        window.clearTimeout(timer.current);
        setResult((previous) => ({ ok, count: (previous?.count ?? 0) + 1 }));
        timer.current = window.setTimeout(() => setResult(null), COPY_MESSAGE_MS);
    };

    return (
        <span className="inline-flex flex-wrap items-center gap-3">
            <Button type="button" variant="outline" onClick={() => void copy()}>
                写す
            </Button>
            <span role="status" className="text-sm">
                {result !== null &&
                    (result.ok ? (
                        <span key={result.count}>写しました。</span>
                    ) : (
                        <span key={result.count} className="text-destructive">
                            写せませんでした。手で控えてください。
                        </span>
                    ))}
            </span>
        </span>
    );
}
