import { useState } from 'react';

/**
 * 表示（明るい・暗い）の決め方と切り替え（3-5c）。
 *
 * - 印：html の要素の class の dark。付いていれば暗い表示（resources/css/app.css の .dark の塊が目的別の層を書き換える）
 * - 覚え：ブラウザの中（localStorage）の鍵 THEME_STORAGE_KEY に 'dark' か 'light'
 * - 初めの決め方：覚えが 'dark' なら暗い、'light' なら明るい。覚えが無い・知らない値・読めないときは OS の設定
 *   （prefers-color-scheme: dark）に従う
 *
 * 描き始める前の決め方は、resources/views/app.blade.php の head の処理（その場に書いた短い文）が同じ形で行う。
 * 画面のコードは head の処理より後に読まれるので、2か所に書く。鍵の名前・値・決め方が同じであることは、
 * tests/js/theme.test.ts が、head の処理の文を取り出して動かし、resolveInitialTheme と同じ答えになるかで見る
 */

export type Theme = 'light' | 'dark';

/** 覚えの鍵の名前（app.blade.php の head の処理と同じ） */
export const THEME_STORAGE_KEY = 'theme';

const DARK_CLASS = 'dark';

/** 覚えた選び。無い・知らない値・読めない（例外が出る）ときは null */
export function readStoredTheme(): Theme | null {
    try {
        const value = window.localStorage.getItem(THEME_STORAGE_KEY);

        return value === 'dark' || value === 'light' ? value : null;
    } catch {
        return null;
    }
}

/** OS の設定が暗い表示か（調べられないときは明るい表示とみなす） */
function systemPrefersDark(): boolean {
    try {
        return window.matchMedia('(prefers-color-scheme: dark)').matches;
    } catch {
        return false;
    }
}

/** 初めの表示（覚え → OS の設定の順） */
export function resolveInitialTheme(): Theme {
    return readStoredTheme() ?? (systemPrefersDark() ? 'dark' : 'light');
}

/** 今の表示（html の要素の印から読む） */
export function currentTheme(): Theme {
    return document.documentElement.classList.contains(DARK_CLASS) ? 'dark' : 'light';
}

/**
 * 表示を替える：印と覚えを同時に替える。覚えに書けないとき（例外）は印だけを替える
 * （その画面の間は切り替わり、読み込み直すと初めの決め方に戻る）
 */
export function applyTheme(theme: Theme): void {
    document.documentElement.classList.toggle(DARK_CLASS, theme === 'dark');
    try {
        window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
        // 覚えに書けなくても、画面は壊さない
    }
}

/** 切り替えのボタンが使う状態。初めは今の印（head の処理が付けたもの）から読む */
export function useTheme(): { theme: Theme; toggle: () => void } {
    const [theme, setTheme] = useState<Theme>(currentTheme);

    return {
        theme,
        toggle: () => {
            const next: Theme = currentTheme() === 'dark' ? 'light' : 'dark';
            applyTheme(next);
            setTheme(next);
        },
    };
}
