import { router } from '@inertiajs/react';
import { useEffect, useState } from 'react';

/**
 * Inertia の送信（訪れ）が1つでも途中にあるかを返す。1つの画面で送るのを1つずつにするために使う
 * （どれかを送っている間は、その画面のほかの送るボタンも止め、送る関数も何もしない）。
 *
 * - Inertia は、送信の始まり（start）と終わり（finish）の知らせを document に出す。終わりの知らせは、
 *   うまくいったとき・誤りが返ったとき・打ち切られたとき・つながらなかったときにも出る
 * - 始まりと終わりの知らせは同じ visit の物を持つので、物で組にして数える（ほかの部品の送信も、
 *   リンクで移るときも数える。どれも同じ1つずつの流れに乗り、前の送信を打ち切るため）
 * - 先読み（prefetch）は数えない。画面を変えない読み込みで、ReLite は今は使っていない
 * - この部品が描かれる前に始まった送信は数えない（終わりの知らせが来ても、組が無いので無視する）
 */
export function useVisitInProgress(): boolean {
    const [inProgress, setInProgress] = useState(false);

    useEffect(() => {
        const visits = new Set<object>();

        const stopListeningStart = router.on('start', (event) => {
            const { visit } = event.detail;
            if (visit.prefetch) {
                return;
            }
            visits.add(visit);
            setInProgress(true);
        });
        const stopListeningFinish = router.on('finish', (event) => {
            if (visits.delete(event.detail.visit)) {
                setInProgress(visits.size > 0);
            }
        });

        return () => {
            stopListeningStart();
            stopListeningFinish();
        };
    }, []);

    return inProgress;
}
