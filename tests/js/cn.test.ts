import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { expect, test } from 'vitest';

import { cn, THEME_EXTENSIONS } from '@/lib/utils';

// テストは Sail の中でリポジトリの一番上から動く（vitest の root）
const css = readFileSync(resolve(process.cwd(), 'resources/css/app.css'), 'utf8');

/** Tailwind の既定の段の名前（cn が初めから知っている。足した名前ではない） */
const DEFAULT_SIZES = ['xs', 'sm', 'md', 'lg', 'xl', '2xl', '3xl', '4xl', 'none', 'full'];

/** app.css の @theme の中で、名前の頭が prefix の名前（後ろの部分）を集める */
function themeNames(prefix: 'text' | 'radius' | 'shadow' | 'container'): string[] {
    const names = new Set<string>();
    for (const block of css.matchAll(/@theme[^{]*\{([^}]*)\}/g)) {
        for (const match of block[1].matchAll(
            new RegExp(`--${prefix}-([a-z0-9-]+?)(--[a-z-]+)?:`, 'g'),
        )) {
            // --text-body--line-height のような添えの名前は、字の大きさのクラスにならない
            if (match[2] === undefined && match[1] !== '*') {
                names.add(match[1]);
            }
        }
    }

    return [...names].filter((name) => !DEFAULT_SIZES.includes(name)).sort();
}

// 3-5b1 の一覧の2
test.each(['text', 'radius', 'shadow', 'container'] as const)(
    'app.css の @theme で足した %s の名前と、cn に教えた名前がそろう',
    (prefix) => {
        expect(themeNames(prefix).length).toBeGreaterThan(0);
        expect([...THEME_EXTENSIONS[prefix]].sort()).toEqual(themeNames(prefix));
    },
);

// 3-5b1 の一覧の1：字の大きさ
test.each(THEME_EXTENSIONS.text)('cn は text-%s を字の大きさと見る', (name) => {
    // 字の大きさどうしは、後のほうだけが残る
    expect(cn('text-sm', `text-${name}`)).toBe(`text-${name}`);
    // 色と字の大きさは、両方が残る
    expect(cn('text-primary-foreground', `text-${name}`)).toBe(
        `text-primary-foreground text-${name}`,
    );
});

// 3-5b1 の一覧の1：角・影・幅
test.each([
    ['rounded-lg', 'rounded-section'],
    ['rounded-lg', 'rounded-panel'],
    ['shadow-sm', 'shadow-section'],
    ['shadow-sm', 'shadow-panel'],
    ['max-w-sm', 'max-w-app'],
    ['max-w-sm', 'max-w-profile'],
    ['max-w-sm', 'max-w-panel'],
])('cn は %s と %s を同じ組と見て、後のほうだけを残す', (before, after) => {
    expect(cn(before, after)).toBe(after);
});

// 3-5b1 の一覧の1：色（足した色の名前は、初めから色と見る。教えなくてよい）
test.each([
    ['bg-primary', 'bg-card'],
    ['text-foreground', 'text-success'],
    ['border-input', 'border-destructive'],
    ['bg-muted', 'bg-overlay'],
])('cn は %s と %s を同じ色の組と見る', (before, after) => {
    expect(cn(before, after)).toBe(after);
    // 色と影は別の組（影の名前を色と取り違えない）
    expect(cn(after, 'shadow-section')).toBe(`${after} shadow-section`);
});
