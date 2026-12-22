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
