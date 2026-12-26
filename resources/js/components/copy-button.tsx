import { Check, Copy } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { IconButton } from '@/components/icon-button';
import { copyText } from '@/lib/clipboard';

/** コピーの結果（済みの印・読み上げの文・失敗の文）を出しておく時間（ミリ秒） */
export const COPY_MESSAGE_MS = 2000;

type CopyButtonProps = {
    /** コピーする文字 */
    text: string;
    /** 何をコピーするか（読み上げの名前は「〇〇をコピー」になる） */
    label: string;
};

type Result = {
    ok: boolean;
    /** 押した回数。同じ結果が続いても、表示を出し直す（読み上げにも、もう一度伝える）ために使う */
    count: number;
};

/**
 * コピーのボタン（回復コード・共有ID・招待コード・仮のパスワードで使う）。アイコンだけのボタン。
 * 押すたびに結果を出し直し、約2秒で消す（表示が残り続けると、2回目に押したときにコピーできたかを確かめにくいため）。
 * - できたとき：アイコンを「済み」の印（Check）に替え、読み上げには見えない文「コピーしました。」で伝える
 * - できなかったとき：赤い文を目に見える形で出す（人が手で控える必要があるため）
 *
 * 結果の置き場所（role="status"）は初めから置いておき、中身だけを変える（読み上げに伝わる形）
 */
export function CopyButton({ text, label }: CopyButtonProps) {
    const [result, setResult] = useState<Result | null>(null);
    const timer = useRef<number | undefined>(undefined);

    useEffect(() => () => window.clearTimeout(timer.current), []);

    const copy = async () => {
        const ok = await copyText(text);

        window.clearTimeout(timer.current);
        setResult((previous) => ({ ok, count: (previous?.count ?? 0) + 1 }));
        timer.current = window.setTimeout(() => setResult(null), COPY_MESSAGE_MS);
    };

    const copied = result?.ok === true;

    return (
        <span className="inline-flex flex-wrap items-center gap-2">
            <IconButton
                label={`${label}をコピー`}
                tooltip="コピー"
                icon={copied ? <Check data-icon="copied" /> : <Copy data-icon="copy" />}
                onClick={() => void copy()}
            />
            <span role="status" className="text-sm">
                {result !== null &&
                    (result.ok ? (
                        <span key={result.count} className="sr-only">
                            コピーしました。
                        </span>
                    ) : (
                        <span key={result.count} className="text-destructive">
                            コピーできませんでした。手で控えてください。
                        </span>
                    ))}
            </span>
        </span>
    );
}
