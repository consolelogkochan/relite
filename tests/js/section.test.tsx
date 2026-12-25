import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';

import { Section } from '@/components/section';

afterEach(() => {
    cleanup();
});

// 3-5b4 の一覧の1（名前の結び）
test('区画は、見出しを名前とする区画（region）として読み上げられる', () => {
    render(
        <>
            <Section title="表示の名前">
                <p>中身1</p>
            </Section>
            <Section title="共有ID">
                <p>中身2</p>
            </Section>
        </>,
    );

    const region = screen.getByRole('region', { name: '表示の名前' });
    expect(region.tagName).toBe('SECTION');
    expect(within(region).getByText('中身1')).toBeTruthy();
    // 2つの区画の見出しの id は重ならない
    const ids = screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.id);
    expect(new Set(ids).size).toBe(2);
    expect(screen.getByRole('region', { name: '共有ID' })).not.toBe(region);
});

// 3-5b4 の一覧の1（頭の行と見た目のクラス）
test('右の操作を渡すと、頭の行で見出しの右に描き、渡さないと頭の行は見出しだけ', () => {
    render(
        <>
            <Section title="招待コード" action={<button type="button">作る</button>}>
                <p>一覧</p>
            </Section>
            <Section title="ログインID">
                <p>taro</p>
            </Section>
        </>,
    );

    const withAction = screen.getByRole('region', { name: '招待コード' });
    const heading = within(withAction).getByRole('heading', { level: 2, name: '招待コード' });
    const headRow = heading.parentElement;
    // 頭の行の子は、左に見出し、右に操作の2つ
    expect(Array.from(headRow?.children ?? []).map((child) => child.textContent)).toEqual([
        '招待コード',
        '作る',
    ]);
    expect(heading.className.split(' ')).toEqual(['text-section-title', 'font-semibold']);
    // 頭の行のすぐ後が中身
    expect(headRow?.nextElementSibling?.textContent).toBe('一覧');

    const withoutAction = screen.getByRole('region', { name: 'ログインID' });
    const onlyHeading = within(withoutAction).getByRole('heading', { level: 2 });
    expect(onlyHeading.parentElement?.children).toHaveLength(1);
    expect(withoutAction.className.split(' ')).toEqual([
        'flex',
        'flex-col',
        'gap-4',
        'rounded-section',
        'border',
        'bg-card',
        'p-6',
        'shadow-section',
    ]);
});
