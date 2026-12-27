import type { InputHints } from '@/types';

/**
 * テストで画面に渡す案内の文（共有データ inputHints）。本物はサーバーが規則の定数から作る
 * （その文が定数と合うことは、tests/Feature/InputHintsTest.php が確かめる）。
 * 画面の側のテストは、受け取った文をそのまま出すことだけを見る
 */
export const INPUT_HINTS: InputHints = {
    password: '8〜72文字。空白を除く半角の英数字と記号',
    displayName: '50文字まで',
    loginId: '3〜30文字。半角の英小文字・数字・_・-',
    recoveryCode: 'ハイフンは入れても入れなくてもよい',
};
