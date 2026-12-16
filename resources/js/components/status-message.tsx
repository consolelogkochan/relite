import { useCallback, useEffect, useRef, useState } from 'react';

/** 終わったことの知らせを出しておく時間（ミリ秒）。写しのボタン（2秒）より長いのは、文が長く読み終える時間が要るため */
export const STATUS_MESSAGE_MS = 5000;

type Message = {
    text: string;
    /** 出した回数。同じ文が続いても、表示を出し直す（読み上げにも、もう一度伝える）ために使う */
    count: number;
};

/**
 * 終わったことの知らせを、出すたびに出し直し、約5秒で消す。
 * 同じ文が続けて来ても、2回目も出たと分かるようにする（写しのボタンと同じ考え方）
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

/**
 * 知らせの置き場所。role="status" の置き場所は初めから置いておき、中身だけを変える（読み上げに伝わる形）
 */
export function StatusMessage({ message }: { message: Message | null }) {
    return (
        <p role="status" className="min-h-5 text-sm text-green-700">
            {message !== null && <span key={message.count}>{message.text}</span>}
        </p>
    );
}
