import { Moon, Sun } from 'lucide-react';

import { IconButton } from '@/components/icon-button';
import { useTheme } from '@/lib/theme';

/**
 * 表示（明るい・暗い）の切り替えのボタン（3-5c。ログインの後のヘッダーに置く）。
 * 読み上げの名前は押すと何が起きるか、浮かぶ説明は短く、アイコンは今の状態（目のボタンと同じ考え方）
 */
export function ThemeToggle() {
    const { theme, toggle } = useTheme();
    const dark = theme === 'dark';

    return (
        <IconButton
            label={dark ? '明るい表示にする' : '暗い表示にする'}
            tooltip={dark ? '明るい表示' : '暗い表示'}
            icon={dark ? <Moon /> : <Sun />}
            onClick={toggle}
        />
    );
}
