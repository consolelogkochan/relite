import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import {
    applyTheme,
    currentTheme,
    readStoredTheme,
    resolveInitialTheme,
    THEME_STORAGE_KEY,
} from '@/lib/theme';

/**
 * resources/views/app.blade.php の head にある、描き始める前の処理の文。
 * jsdom はページを読み込まないので、文を取り出して、ここで動かす
 */
const BLADE = readFileSync(resolve(process.cwd(), 'resources/views/app.blade.php'), 'utf8');
const HEAD_SCRIPT = (() => {
    const match = /<script data-theme-init>([\s\S]*?)<\/script>/.exec(BLADE);
    if (match === null) {
        throw new Error('app.blade.php に <script data-theme-init> が見つかりません');
    }

    return match[1];
})();

/** head の処理を動かし、印が付いたかを返す */
function runHeadScript(): 'dark' | 'light' {
    document.documentElement.classList.remove('dark');
    new Function(HEAD_SCRIPT)();

    return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
}

/** OS の設定を差し替える（jsdom には matchMedia が無い） */
function setSystemDark(dark: boolean) {
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
        matches: query === '(prefers-color-scheme: dark)' && dark,
        media: query,
    })) as unknown as typeof window.matchMedia;
}

/** ブラウザの覚えの読み書きで例外が出るようにする（覚えが使えないブラウザ） */
function breakStorage() {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
        throw new Error('SecurityError');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new Error('SecurityError');
    });
}

beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.classList.remove('dark');
    setSystemDark(false);
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe('初めの決め方（画面の関数 resolveInitialTheme）', () => {
    // 一覧の3：覚えた選びのとおり
    test.each([
        ['dark', false, 'dark'],
        ['dark', true, 'dark'],
        ['light', false, 'light'],
        ['light', true, 'light'],
    ] as const)(
        '覚えが %s なら、OS の設定（暗い=%s）に関わらず %s',
        (stored, systemDark, expected) => {
            window.localStorage.setItem(THEME_STORAGE_KEY, stored);
            setSystemDark(systemDark);

            expect(resolveInitialTheme()).toBe(expected);
        },
    );

    // 一覧の4：覚えが無いときは OS の設定
    test.each([
        [true, 'dark'],
        [false, 'light'],
    ] as const)('覚えが無いとき、OS の設定が暗い=%s なら %s', (systemDark, expected) => {
        setSystemDark(systemDark);

        expect(readStoredTheme()).toBeNull();
        expect(resolveInitialTheme()).toBe(expected);
    });

    // 一覧の6：知らない値は、覚えが無いときと同じ
    test.each(['Dark', 'system', '', 'true'])(
        '覚えに知らない値「%s」があれば、OS の設定に従う',
        (value) => {
            window.localStorage.setItem(THEME_STORAGE_KEY, value);

            expect(readStoredTheme()).toBeNull();
            setSystemDark(true);
            expect(resolveInitialTheme()).toBe('dark');
            setSystemDark(false);
            expect(resolveInitialTheme()).toBe('light');
        },
    );

    // 一覧の5：覚えが読めないとき、例外を外に出さず OS の設定に従う
    test('覚えの読み書きで例外が出ても、OS の設定で決まる', () => {
        breakStorage();

        setSystemDark(true);
        expect(() => resolveInitialTheme()).not.toThrow();
        expect(resolveInitialTheme()).toBe('dark');
        setSystemDark(false);
        expect(resolveInitialTheme()).toBe('light');
    });

    test('OS の設定も調べられないときは、明るい表示', () => {
        breakStorage();
        window.matchMedia = vi.fn().mockImplementation(() => {
            throw new Error('no matchMedia');
        }) as unknown as typeof window.matchMedia;

        expect(resolveInitialTheme()).toBe('light');
    });
});

describe('切り替え（applyTheme・currentTheme）', () => {
    // 一覧の2：印と覚えを同時に替える
    test('暗い表示にすると印が付いて覚えに dark、明るい表示にすると印が外れて覚えに light', () => {
        applyTheme('dark');
        expect(document.documentElement.classList.contains('dark')).toBe(true);
        expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
        expect(currentTheme()).toBe('dark');

        applyTheme('light');
        expect(document.documentElement.classList.contains('dark')).toBe(false);
        expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');
        expect(currentTheme()).toBe('light');
    });

    // 一覧の5：覚えに書けなくても、その画面の間は切り替わる
    test('覚えに書けないときも、印は替わり、例外を外に出さない', () => {
        breakStorage();

        expect(() => applyTheme('dark')).not.toThrow();
        expect(document.documentElement.classList.contains('dark')).toBe(true);
        applyTheme('light');
        expect(document.documentElement.classList.contains('dark')).toBe(false);
    });
});

// 一覧の3・8：head の処理（app.blade.php）は、画面の関数と同じ鍵・同じ値・同じ決め方
describe('描き始める前の処理（app.blade.php の head）', () => {
    test('head の処理は、画面の関数と同じ鍵の名前を読む', () => {
        expect(HEAD_SCRIPT).toContain(`localStorage.getItem('${THEME_STORAGE_KEY}')`);
        expect(HEAD_SCRIPT).toContain("'(prefers-color-scheme: dark)'");
    });

    const STORED = [null, 'dark', 'light', 'Dark', 'system'] as const;
    const cases = STORED.flatMap((stored) =>
        [true, false].flatMap((systemDark) =>
            [false, true].map((broken) => [stored, systemDark, broken] as const),
        ),
    );

    test.each(cases)(
        '覚え=%s・OS が暗い=%s・覚えが壊れている=%s で、head の処理と画面の関数が同じ答え',
        (stored, systemDark, broken) => {
            if (stored !== null) {
                window.localStorage.setItem(THEME_STORAGE_KEY, stored);
            }
            setSystemDark(systemDark);
            if (broken) {
                breakStorage();
            }

            expect(() => runHeadScript()).not.toThrow();
            expect(runHeadScript()).toBe(resolveInitialTheme());
        },
    );

    test('head の処理は、暗いと決めたら印を付け、明るいと決めたら前に付いていた印も外す', () => {
        window.localStorage.setItem(THEME_STORAGE_KEY, 'dark');
        expect(runHeadScript()).toBe('dark');

        window.localStorage.setItem(THEME_STORAGE_KEY, 'light');
        document.documentElement.classList.add('dark');
        new Function(HEAD_SCRIPT)();
        expect(document.documentElement.classList.contains('dark')).toBe(false);
    });

    test('head の処理は、OS の設定も調べられないとき、例外を外に出さず明るい表示', () => {
        breakStorage();
        window.matchMedia = vi.fn().mockImplementation(() => {
            throw new Error('no matchMedia');
        }) as unknown as typeof window.matchMedia;

        expect(() => runHeadScript()).not.toThrow();
        expect(runHeadScript()).toBe('light');
    });
});
