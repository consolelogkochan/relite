import { Eye, EyeOff } from 'lucide-react';

import { FieldFrame, INPUT_CLASS, type FieldInputProps } from '@/components/field-frame';
import { IconButton } from '@/components/icon-button';
import { usePasswordVisibility } from '@/lib/use-password-visibility';

type PasswordFieldProps = FieldInputProps & {
    id: string;
    label: string;
    /** ラベルの横に出す案内の文 */
    hint?: string;
    error?: string;
};

/**
 * 目のボタンで見せるか隠すかを切り替えられるパスワードの欄（ラベル・案内の文・誤りの文の形とつなぎは FieldFrame）。
 * 目のボタンはアイコンだけのボタン（IconButton）で、入力欄の右の内側に置く（40px で、入力欄の高さと同じ）。
 * 目の絵は今の状態を表す（見えているときは開いた目、隠れているときは閉じた目）。
 * 読み上げの名前は、押すと何が起きるかを伝える（「パスワードを表示」「パスワードを隠す」）。浮かぶ説明は「表示」「隠す」。
 * ボタンは aria-controls で入力欄を指す。type="button" なので、押してもフォームは送られない
 */
export function PasswordField({ id, label, hint, error, ...input }: PasswordFieldProps) {
    const { visible, toggle } = usePasswordVisibility();

    return (
        <FieldFrame id={id} label={label} hint={hint} error={error}>
            {(connection) => (
                <div className="relative">
                    <input
                        {...input}
                        {...connection}
                        type={visible ? 'text' : 'password'}
                        className={`${INPUT_CLASS} pr-10`}
                    />
                    <div className="absolute inset-y-0 right-0">
                        <IconButton
                            label={visible ? 'パスワードを隠す' : 'パスワードを表示'}
                            tooltip={visible ? '隠す' : '表示'}
                            icon={
                                visible ? (
                                    <Eye aria-hidden="true" data-icon="eye" />
                                ) : (
                                    <EyeOff aria-hidden="true" data-icon="eye-off" />
                                )
                            }
                            onClick={toggle}
                            controlsId={id}
                        />
                    </div>
                </div>
            )}
        </FieldFrame>
    );
}
