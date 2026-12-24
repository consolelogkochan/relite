import { createCn } from 'cn/config';

/**
 * resources/css/app.css の @theme で足した名前（目的別の層の段）。
 * cn は Tailwind の既定の段（sm・lg など）しか知らないので、足した名前を教えないと、
 * text-body を文字の色と見て色のクラスを消したり、rounded-section と rounded-lg の両方を残したりする。
 * app.css の @theme に名前を足したら、ここにも足す（tests/js/cn.test.ts が、2つがそろっているかを見る）
 */
export const THEME_EXTENSIONS = {
    text: ['page-title', 'section-title', 'body', 'brand', 'guest-brand', 'panel-title'],
    radius: ['section', 'panel'],
    shadow: ['section', 'panel'],
    container: ['app', 'profile', 'panel'],
} as const;

/**
 * クラスの名前をまとめる関数。部品とページは、'cn' を直に読まずに、これを読む（eslint.config.js で禁じている）
 */
export const cn = createCn({
    extend: {
        theme: {
            text: [...THEME_EXTENSIONS.text],
            radius: [...THEME_EXTENSIONS.radius],
            shadow: [...THEME_EXTENSIONS.shadow],
            container: [...THEME_EXTENSIONS.container],
        },
    },
});
