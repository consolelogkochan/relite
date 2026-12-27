import { FieldFrame, INPUT_CLASS, type FieldInputProps } from '@/components/field-frame';

type FieldProps = FieldInputProps & {
    id: string;
    label: string;
    /** ラベルの横に出す案内の文 */
    hint?: string;
    error?: string;
};

/** ラベルと入力欄と案内の文と誤りの文をまとめた欄（形とつなぎは FieldFrame） */
export function Field({ id, label, hint, error, ...input }: FieldProps) {
    return (
        <FieldFrame id={id} label={label} hint={hint} error={error}>
            {(connection) => <input {...input} {...connection} className={INPUT_CLASS} />}
        </FieldFrame>
    );
}
