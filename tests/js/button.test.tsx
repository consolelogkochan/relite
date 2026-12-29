import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';

import { Button } from '@/components/ui/button';

afterEach(() => {
    cleanup();
});

function classesOf(name: string): string[] {
    return screen.getByRole('button', { name }).className.split(' ');
}

// 3-5a の欠点指摘の直し：大きさの段は sm < default（40px）< lg（44px）
test('lg のボタンは高さ 44px（h-11）で、default は 40px（h-10）', () => {
    render(
        <>
            <Button>ふつう</Button>
            <Button size="lg">大きい</Button>
        </>,
    );

    expect(classesOf('ふつう')).toContain('h-10');
    expect(classesOf('大きい')).toContain('h-11');
    expect(classesOf('大きい')).not.toContain('h-10');
});

// cn（tailwind-merge と同じ形のまとめ方）は、@theme で足した字の大きさの名前（text-body など）を
// 色のクラスと見て、text-primary-foreground を消してしまう。lg の字の大きさは text-(length:--text-body) で書く
test('lg の主のボタンは、主の色の上の文字の色を保ち、字の大きさは 15px の1つだけ', () => {
    render(<Button size="lg">大きい</Button>);

    const classes = classesOf('大きい');
    expect(classes).toContain('text-primary-foreground');
    expect(classes).toContain('text-(length:--text-body)');
    expect(classes).not.toContain('text-sm');
    expect(classes).not.toContain('text-body');
});

// 3-5b2 の一覧の6：アイコンの段も icon-sm < icon（40px。default と同じ高さ）< icon-lg（44px。lg と同じ高さ）
test('アイコンの段は icon-sm（28px）< icon（40px）< icon-lg（44px）', () => {
    render(
        <>
            <Button size="icon-sm" aria-label="小さい" />
            <Button size="icon" aria-label="ふつう" />
            <Button size="icon-lg" aria-label="大きい" />
        </>,
    );

    expect(classesOf('小さい')).toContain('size-7');
    expect(classesOf('ふつう')).toContain('size-10');
    expect(classesOf('大きい')).toContain('size-11');
});

// 3-5c の直しの一覧の3：主のボタンに乗せたときは、透かさずに目的の名前の色（白い字との比が下がらない）
test('主のボタンに乗せたときの地は primary-hover で、主の色を透かすクラスを使わない', () => {
    render(<Button>主</Button>);

    const classes = classesOf('主');
    expect(classes).toContain('hover:bg-primary-hover');
    expect(classes.filter((name) => name.startsWith('hover:bg-primary/'))).toEqual([]);
});
