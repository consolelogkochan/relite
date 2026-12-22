import { Eye, EyeOff } from 'lucide-react';
import type { InputHTMLAttributes } from 'react';

import { usePasswordVisibility } from '@/lib/use-password-visibility';

type PasswordFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & {
    id: string;
    label: string;
    error?: string;
};

/**
 * 目のボタンで見せるか隠すかを切り替えられるパスワードの欄（ラベル・入力欄・誤りの文の形は Field と同じ）。
 * 目の絵は今の状態を表す（見えているときは開いた目、隠れているときは閉じた目）。
 * 読み上げの名前は、押すと何が起きるかを伝える（「パスワードを表示」「パスワードを隠す」）。
 * ボタンは type="button" なので、押してもフォームは送られない
 */
export function PasswordField({ id, label, error, ...input }: PasswordFieldProps) {
    const { visible, toggle } = usePasswordVisibility();

    return (
        <div className="flex flex-col gap-1">
            <label htmlFor={id} className="text-sm font-medium text-label">
                {label}
            </label>
            <div className="relative">
                <input
                    id={id}
                    name={id}
                    type={visible ? 'text' : 'password'}
                    className="w-full h-10 rounded-lg border border-input bg-card px-3 text-sm aria-invalid:border-destructive pr-10"
                    aria-invalid={error !== undefined}
                    {...input}
                />
                <button
                    type="button"
                    onClick={toggle}
                    aria-label={visible ? 'パスワードを隠す' : 'パスワードを表示'}
                    aria-controls={id}
                    className="absolute inset-y-0 right-0 flex items-center px-3 rounded-r-lg text-muted-foreground"
                >
                    {visible ? (
                        <Eye aria-hidden="true" data-icon="eye" className="size-4" />
                    ) : (
                        <EyeOff aria-hidden="true" data-icon="eye-off" className="size-4" />
                    )}
                </button>
            </div>
            {error !== undefined && <p className="text-sm text-destructive">{error}</p>}
        </div>
    );
}
