import { useCallback, useEffect, useRef, useState } from 'react';

/** その画面での操作の結果の知らせを出しておく時間（ミリ秒）。コピーのボタン（2秒）より長いのは、文が長く読み終える時間が要るため */
export const STATUS_MESSAGE_MS = 5000;

type Message = {
    text: string;
    /** 出した回数。同じ文が続いても、表示を出し直す（読み上げにも、もう一度伝える）ために使う */
    count: number;
};

/**
 * その画面での操作の結果の知らせを、出すたびに出し直し、約5秒で消す。
 * 同じ文が続けて来ても、2回目も出たと分かるようにする（コピーのボタンと同じ考え方）
 */
export function useStatusMessage() {
    const [message, setMessage] = useState<Message | null>(null);
    const timer = useRef<number | undefined>(undefined);

    useEffect(() => () => window.clearTimeout(timer.current), []);

    const show = useCallback((text: unknown) => {
        if (typeof text !== 'string') {
            return;
        }

        window.clearTimeout(timer.current);
        setMessage((previous) => ({ text, count: (previous?.count ?? 0) + 1 }));
        timer.current = window.setTimeout(() => setMessage(null), STATUS_MESSAGE_MS);
    }, []);

    return { message, show };
}

type StatusMessageProps =
    /** その画面での操作の結果（useStatusMessage の message）。約5秒で消える */
    | { message: Message | null; text?: never }
    /** 画面に移ってきたときの知らせ（サーバーが渡した文）。消えない */
    | { text: string | null; message?: never };

/**
 * うまくいったことの知らせ（薄い緑の帯）。知らせはどの画面もこの部品で出す。
 * 2つの形がある：
 * - その画面での操作の結果（message）：useStatusMessage と組み、約5秒で消す。同じ文でも出し直す
 * - 画面に移ってきたときの知らせ（text）：消えない（再設定の後のログインの画面など）
 *
 * どちらも role="status" の置き場所は初めから置いておき、中身だけを変える（読み上げは、置き場所の中身が
 * 変わったときに伝える）。画面を開いた時点で中身がある形（text）は、読み上げが変わったと受け取らず、
 * 読み上げない見込み（読み上げの人は、画面を読み進めたときに帯の文に出会う）
 */
export function StatusMessage(props: StatusMessageProps) {
    const content =
        props.message !== undefined
            ? props.message && { key: props.message.count, text: props.message.text }
            : props.text !== null && { key: 0, text: props.text };

    return (
        <div role="status" data-slot="status-message">
            {content && (
                <p
                    key={content.key}
                    className="rounded-lg border border-success-border bg-success-bg px-3 py-2 text-sm text-success"
                >
                    {content.text}
                </p>
            )}
        </div>
    );
}
