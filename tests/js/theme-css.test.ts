import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test } from 'vitest';

/**
 * resources/css/app.css の暗い表示の作りを、文として見る（3-5c）。
 * 画面の色そのもの（ブラウザが描いた色）は人がブラウザで見る
 */
const CSS = readFileSync(resolve(process.cwd(), 'resources/css/app.css'), 'utf8');

/** 「選び手 {」から対応する「}」までの中身（注釈を除く）。同じ選び手が複数あれば全部 */
function blocks(selector: string): string[] {
    const found: string[] = [];
    const pattern = new RegExp(`^${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{$`, 'gm');
    for (const match of CSS.matchAll(pattern)) {
        const start = (match.index ?? 0) + match[0].length;
        const end = CSS.indexOf('\n}', start);
        found.push(CSS.slice(start, end).replace(/\/\*[\s\S]*?\*\//g, ''));
    }

    return found;
}

/** 中身から「--名前: 値;」を取り出す */
function declarations(body: string): Map<string, string> {
    const map = new Map<string, string>();
    for (const match of body.matchAll(/^\s*(--[\w-]+):\s*([^;]+);/gm)) {
        map.set(match[1], match[2].trim());
    }

    return map;
}

const [baseLayer, purposeLayer] = blocks(':root').map(declarations);
const [darkBody] = blocks('.dark');
const darkLayer = declarations(darkBody);

/** 目的別の層の色の名前（角・影は書き換えない） */
const NOT_COLORS = [
    '--radius',
    '--section-radius',
    '--panel-radius',
    '--section-shadow',
    '--panel-shadow',
];
const purposeColors = [...purposeLayer.keys()].filter((name) => !NOT_COLORS.includes(name));

// 一覧の9
test('@custom-variant dark は、Tailwind の文書の形（印の付いた要素とその中）', () => {
    expect(CSS).toContain('@custom-variant dark (&:where(.dark, .dark *));');
    expect(CSS).not.toContain('(&:is(.dark *))');
});

// 一覧の9
test('印が付くと、color-scheme が dark になる', () => {
    expect(darkBody).toMatch(/^\s*color-scheme: dark;$/m);
});

// 一覧の10：目的別の層の全部の色の名前に、暗い値がある（3-5a・3-5b で足した10個を含む）
test('目的別の層の色の名前は、全部 .dark の塊にもある。.dark にしか無い名前は無い', () => {
    expect(purposeColors.length).toBeGreaterThanOrEqual(27);
    for (const name of [
        '--success',
        '--success-bg',
        '--success-border',
        '--label',
        '--hint',
        '--link',
        '--link-hover',
        '--avatar',
        '--avatar-foreground',
        '--overlay',
    ]) {
        expect(purposeColors).toContain(name);
    }
    expect([...darkLayer.keys()].sort()).toEqual([...purposeColors].sort());
});

// 一覧の10：暗い値は、どれも基礎の層の名前を指す（直の色や oklch の数を書かない）
test('.dark の値は、基礎の層にある名前だけを指す', () => {
    for (const [name, value] of darkLayer) {
        const refs = [...value.matchAll(/var\((--[\w-]+)\)/g)].map((match) => match[1]);
        expect(refs.length, name).toBeGreaterThan(0);
        for (const ref of refs) {
            expect(ref.startsWith('--base-'), `${name} → ${ref}`).toBe(true);
            expect(baseLayer.has(ref), `${name} → ${ref}`).toBe(true);
        }
        expect(value, name).not.toMatch(/#[0-9a-f]{3,8}|oklch\(|\brgba?\(|\bhsla?\(/i);
    }
});

// 一覧の13：藍みのある地は、灰の段と別の名前。明るい表示の画面の地はそれを指し、値は前と同じ
test('明るい表示の画面の地は、灰の段と別の名前の藍みのある地（#f6f6fb）', () => {
    expect(purposeLayer.get('--background')).toBe('var(--base-indigo-wash)');
    expect(baseLayer.get('--base-indigo-wash')).toBe('#f6f6fb');
    // 灰の段は Tailwind の zinc と同じ値（50 は藍みの無い段）
    expect(baseLayer.get('--base-gray-50')).toBe('#fafafa');
});
