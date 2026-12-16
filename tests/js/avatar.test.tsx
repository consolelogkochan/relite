import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';

import { Avatar, initialOf } from '@/components/avatar';

afterEach(() => {
    cleanup();
});

// 一覧の1
test('頭の1文字は、2つの符号に分かれる文字（絵文字など）も1文字として取る', () => {
    expect(initialOf('😀ふじ')).toBe('😀');
    expect(initialOf('𠮷田')).toBe('𠮷');
    expect(initialOf('  taro')).toBe('t');
    expect(initialOf('')).toBe('?');
});

// 一覧の1（アバターの画像を入れるときの備え）
test('器は、画像の場所を渡せば頭の文字の代わりに画像を出す', () => {
    const { container } = render(<Avatar name="太郎" imageUrl="/avatars/taro.png" />);

    expect(container.querySelector('img')?.getAttribute('src')).toBe('/avatars/taro.png');
    expect(container.textContent).toBe('');
    cleanup();

    const { container: plain } = render(<Avatar name="太郎" />);
    expect(plain.querySelector('img')).toBeNull();
    expect(plain.textContent).toBe('太');
});

// 一覧の27（器の大きさを渡せる。既定は小さい器）
test('器は大きさを渡せ、既定は小さい器', () => {
    const { container } = render(<Avatar name="太郎" size="lg" />);
    expect(container.querySelector('[data-size="lg"]')).not.toBeNull();
    cleanup();

    const { container: plain } = render(<Avatar name="太郎" />);
    expect(plain.querySelector('[data-size="sm"]')).not.toBeNull();
});
