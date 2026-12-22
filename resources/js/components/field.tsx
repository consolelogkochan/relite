import type { InputHTMLAttributes } from 'react';

type FieldProps = InputHTMLAttributes<HTMLInputElement> & {
    id: string;
    label: string;
    error?: string;
};

/** ラベルと入力欄と誤りの文をまとめた欄 */
export function Field({ id, label, error, ...input }: FieldProps) {
    return (
        <div className="flex flex-col gap-1">
            <label htmlFor={id} className="text-sm font-medium text-label">
                {label}
            </label>
            <input
                id={id}
                name={id}
                className="h-10 rounded-lg border border-input bg-card px-3 text-sm aria-invalid:border-destructive"
                aria-invalid={error !== undefined}
                {...input}
            />
            {error !== undefined && <p className="text-sm text-destructive">{error}</p>}
        </div>
    );
}
