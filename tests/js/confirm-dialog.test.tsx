import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';

import { ConfirmDialog } from '@/components/confirm-dialog';

afterEach(() => {
    cleanup();
});

function renderDialog(onConfirm = vi.fn()) {
    render(
        <ConfirmDialog
            title="共有IDを作り直しますか？"
            description="今の共有IDは使えなくなります。"
            confirmLabel="作り直す"
            onConfirm={onConfirm}
            triggerLabel="共有IDを作り直す"
        />,
    );

    return { onConfirm, trigger: screen.getByRole('button', { name: '共有IDを作り直す' }) };
}

/** 開くボタンを押して、窓（role="alertdialog"）を返す */
function open(trigger: HTMLElement) {
    fireEvent.click(trigger);

    return screen.getByRole('alertdialog');
}

// 3-5b1 の一覧の6・13
test('開くと、見出しが名前・説明の文が説明の窓が出て、初めのフォーカスは「やめる」にある', () => {
    const { trigger } = renderDialog();
    expect(screen.queryByRole('alertdialog')).toBeNull();

    const dialog = open(trigger);

    // 読み上げの名前と説明（aria-labelledby・aria-describedby）
    expect(screen.getByRole('alertdialog', { name: '共有IDを作り直しますか？' })).toBe(dialog);
    const describedBy = dialog.getAttribute('aria-describedby');
    expect(describedBy).not.toBeNull();
    expect(document.getElementById(describedBy ?? '')?.textContent).toBe(
        '今の共有IDは使えなくなります。',
    );
    expect(document.activeElement).toBe(within(dialog).getByRole('button', { name: 'やめる' }));
});

// 3-5b1 の一覧の13（ボタンの並びと形）
test('ボタンは、左に「やめる」（outline）、右に進むボタン（主の色）の順に並ぶ', () => {
    const { trigger } = renderDialog();
    const dialog = open(trigger);

    const buttons = within(dialog).getAllByRole('button');
    expect(buttons.map((button) => button.textContent)).toEqual(['やめる', '作り直す']);
    expect(buttons.map((button) => button.getAttribute('data-variant'))).toEqual([
        'outline',
        'default',
    ]);
});

// 窓を中央に（見出し・説明を中央、ボタンを同じ幅の横並びにする部品の形）
test('窓の箱は小さい形（data-size="sm"）で描かれ、ボタンは左に「やめる」、右に進むボタン', () => {
    const { trigger } = renderDialog();
    const dialog = open(trigger);

    expect(dialog.getAttribute('data-size')).toBe('sm');
    const footer = dialog.querySelector('[data-slot="alert-dialog-footer"]');
    expect(
        Array.from(footer?.querySelectorAll('button') ?? []).map((button) => button.textContent),
    ).toEqual(['やめる', '作り直す']);
});

// 見出しの字（区画の見出しと同じ字にし、部品の字が残らない）
test('窓の見出しは区画の見出しと同じ字（text-section-title font-semibold）で、部品の text-base font-medium が残らない', () => {
    const { trigger } = renderDialog();
    const dialog = open(trigger);

    const classes = within(dialog)
        .getByRole('heading', { name: '共有IDを作り直しますか？' })
        .className.split(' ');
    expect(classes).toEqual(expect.arrayContaining(['text-section-title', 'font-semibold']));
    expect(classes).not.toContain('text-base');
    expect(classes).not.toContain('font-medium');
});

// 見出しと説明の折り返し（日本語の文節で折り返す）
test('窓の見出しと説明には、文節で折り返す指定（[word-break:auto-phrase]）が当たる', () => {
    const { trigger } = renderDialog();
    const dialog = open(trigger);

    const title = within(dialog).getByRole('heading', { name: '共有IDを作り直しますか？' });
    const description = within(dialog).getByText('今の共有IDは使えなくなります。');
    expect(title.className.split(' ')).toContain('[word-break:auto-phrase]');
    expect(description.className.split(' ')).toContain('[word-break:auto-phrase]');
});

// 3-5b1 の一覧の7（やめる）
test('「やめる」を押すと、窓が閉じ、何もせず、フォーカスが開いたボタンに戻る', async () => {
    const { onConfirm, trigger } = renderDialog();
    const dialog = open(trigger);

    fireEvent.click(within(dialog).getByRole('button', { name: 'やめる' }));

    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(onConfirm).not.toHaveBeenCalled();
    await waitFor(() => expect(document.activeElement).toBe(trigger));
});

// 3-5b1 の一覧の7（Esc）
test('Esc を押すと、窓が閉じ、何もせず、フォーカスが開いたボタンに戻る', async () => {
    const { onConfirm, trigger } = renderDialog();
    open(trigger);

    fireEvent.keyDown(document.activeElement as Element, { key: 'Escape' });

    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(onConfirm).not.toHaveBeenCalled();
    await waitFor(() => expect(document.activeElement).toBe(trigger));
});

// 3-5b1 の一覧の8
test('進むボタンを押すと、窓が閉じてから、進むときの処理を1回呼ぶ', () => {
    const onConfirm = vi.fn(() => {
        // 呼ばれたときには、窓はもう閉じている
        expect(screen.queryByRole('alertdialog')).toBeNull();
    });
    const { trigger } = renderDialog(onConfirm);
    const dialog = open(trigger);

    fireEvent.click(within(dialog).getByRole('button', { name: '作り直す' }));

    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('alertdialog')).toBeNull();
});

// 3-5b1 の一覧の10
test('窓の外（背景の幕）を押しても、窓は閉じず、何もしない', async () => {
    const { onConfirm, trigger } = renderDialog();
    open(trigger);
    // 部品は、開いた次の時刻から外を押したかを見はじめる
    await act(() => new Promise((resolve) => setTimeout(resolve, 0)));

    const overlay = document.querySelector('[data-slot="alert-dialog-overlay"]');
    expect(overlay).not.toBeNull();
    fireEvent.pointerDown(overlay as Element);
    fireEvent.click(overlay as Element);
    fireEvent.pointerDown(document.body);

    expect(screen.getByRole('alertdialog')).toBeTruthy();
    expect(onConfirm).not.toHaveBeenCalled();
});

// 3-5b1 の一覧の11（幕の色は目的別の層の名前）
test('背景の幕は、目的別の層の bg-overlay で塗る', () => {
    const { trigger } = renderDialog();
    open(trigger);

    const overlay = document.querySelector('[data-slot="alert-dialog-overlay"]');
    expect(overlay?.className.split(' ')).toContain('bg-overlay');
});
