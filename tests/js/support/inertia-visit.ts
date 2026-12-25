import { act } from '@testing-library/react';

/**
 * Inertia が送信の始まりに document へ出す知らせ（inertia:start）を、テストから出す。
 * 本物の Inertia も、送信の始まりと終わりに同じ visit の物を載せて出す。返した物を finishVisit に渡す
 */
export function startVisit(visit: Record<string, unknown> = {}): Record<string, unknown> {
    act(() => {
        document.dispatchEvent(new CustomEvent('inertia:start', { detail: { visit } }));
    });

    return visit;
}

/** 送信の終わりの知らせ（inertia:finish）を出す。うまくいったとき・誤り・打ち切りのどれでも出る */
export function finishVisit(visit: Record<string, unknown>): void {
    act(() => {
        document.dispatchEvent(new CustomEvent('inertia:finish', { detail: { visit } }));
    });
}
