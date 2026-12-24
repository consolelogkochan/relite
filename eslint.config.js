import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
    { ignores: ['node_modules', 'vendor', 'public', 'bootstrap/ssr', 'storage'] },
    js.configs.recommended,
    tseslint.configs.recommended,
    {
        files: ['resources/js/**/*.{ts,tsx}', 'tests/js/**/*.{ts,tsx}'],
        plugins: { 'react-hooks': reactHooks },
        rules: { ...reactHooks.configs.recommended.rules },
        languageOptions: { globals: { ...globals.browser } },
    },
    {
        // クラスをまとめる cn は、@theme で足した名前を教えた resources/js/lib/utils.ts から読む。
        // shadcn の道具が書き写す部品は 'cn' を直に読むので、足したときにここで気づく
        files: ['resources/js/**/*.{ts,tsx}', 'tests/js/**/*.{ts,tsx}'],
        ignores: ['resources/js/lib/utils.ts'],
        rules: {
            'no-restricted-imports': [
                'error',
                {
                    paths: [
                        {
                            name: 'cn',
                            message: "'@/lib/utils' の cn を読む（足した名前を教えてある）",
                        },
                        {
                            name: 'cn/config',
                            message: 'cn の設定は resources/js/lib/utils.ts の1か所に置く',
                        },
                    ],
                },
            ],
        },
    },
    prettier,
);
