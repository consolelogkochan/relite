import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';

import { CopyableValue } from '@/components/copyable-value';

afterEach(() => {
    cleanup();
});

// 3-5b2 の一覧の10
test('値は枠の中に等幅で入り、すぐ右にコピーのボタンがある', () => {
    render(<CopyableValue value="abcd1234" label="招待コード" />);

    const value = screen.getByText('abcd1234');
    expect(value.className.split(' ')).toEqual(
        expect.arrayContaining(['rounded-lg', 'border', 'border-input', 'font-mono']),
    );
    // 値の次（右）が、コピーのボタンを包む要素
    const next = value.nextElementSibling;
    expect(next?.querySelector('button')).toBe(
        screen.getByRole('button', { name: '招待コードをコピー' }),
    );
});

// 3-5b2 の一覧の10（値の読み上げの名前）
test('値の枠には読み上げの名前を付けない', () => {
    render(<CopyableValue value="bbbb" label="回復コード" />);

    expect(screen.getByText('bbbb').getAttribute('aria-label')).toBeNull();
    expect(screen.queryByLabelText('回復コード')).toBeNull();
});
