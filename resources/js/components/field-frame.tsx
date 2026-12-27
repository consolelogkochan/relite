import type { ChangeEvent, InputHTMLAttributes, ReactNode } from 'react';

/** 入力欄のクラス。Field と PasswordField の入力欄は、どちらもこれを使う（字は本文と同じ 15px） */
export const INPUT_CLASS =
    'h-10 w-full rounded-lg border border-input bg-card px-3 text-body aria-invalid:border-destructive';

/**
 * Field と PasswordField が使う側から受け取る、入力欄の属性。使っているのはこの3つだけなので、3つだけを受け取る
 * （渡せるものが型で見える。ほかの属性を渡すと型の検査で落ちる）。新しい属性が要るときは、ここに足す
 */
export type FieldInputProps = {
    value: string;
    onChange: (event: ChangeEvent<HTMLInputElement>) => void;
    autoComplete: NonNullable<InputHTMLAttributes<HTMLInputElement>['autoComplete']>;
};

/** 土台が入力欄に渡す、案内の文と誤りの文へのつなぎ */
export type FieldConnection = {
    id: string;
    name: string;
    'aria-describedby': string | undefined;
    'aria-invalid': boolean;
};

type FieldFrameProps = {
    /** 入力欄の id（＝サーバーの欄の名前）。下の表の①②の元で、③もここから作る */
    id: string;
    label: string;
    /** ラベルの横に出す案内の文（決まりの値など。サーバーから受け取る） */
    hint?: string;
    /** サーバーが返した誤りの文（欄ごとに1つ） */
    error?: string;
    /** 入力欄を描く関数。土台が作ったつなぎを受け取り、入力欄に付ける */
    children: (connection: FieldConnection) => ReactNode;
};

/**
 * 入力欄の土台。ラベル・案内の文・誤りの文と、それらを入力欄につなぐこと（aria-describedby・aria-invalid）を受け持つ。
 * Field と PasswordField はこの上に入力欄だけを置く（形とつなぎ方を1か所にまとめる）。
 *
 * id の役目（どこから来て、どこで作るか）：
 *
 * | 役目 | 付ける所 | 元 | 作る所 |
 * | --- | --- | --- | --- |
 * | ① ラベルと欄を結ぶ | label の for と input の id | 画面が書く欄の id（＝サーバーの欄の名前） | 画面（そのまま使う） |
 * | ② 送るときの名前と誤りの鍵 | input の name、errors の鍵 | ①と同じ | 画面（土台が name に写す） |
 * | ③ 読み上げの指し先 | 案内の文・誤りの文の id と、input の aria-describedby | ①から作る（`<id>-hint`・`<id>-error`） | 土台だけ |
 *
 * ①②は画面が書く1つの id で、③は土台が①から作るので、画面は③を書かない。
 * 区画（Section）の見出しの id は、これとは別に React の useId で作る（欄の id と重ならない）。
 *
 * 並びは「ラベル・案内の文 → 入力欄 → 誤りの文」。案内の文はラベルの要素の外に置く（読み上げの名前は短いまま、
 * 案内は説明として読まれる）。案内の文には括弧も印も付けず、ラベルとは色（text-hint。ラベルより薄い）・字の太さ・間で分ける
 * （括弧は「パスワード（確認）」のようにラベルの名前だけが使う）。ラベルの行は折り返せる（狭い画面では長い案内が次の行へ行く）。
 *
 * 入力欄は、描く関数（children）で受け取る。パスワードの欄は入力欄の横に目のボタンを置くので、
 * 入力欄の置き場所は使う部品が決め、つなぎ（id の組み立て）は土台が決める。
 * aria-describedby には、在るものだけを「案内の文 → 誤りの文」の順で入れる（無い id を指さない）。
 * 読み上げでは、欄に移ったときにラベルの後に案内の文と誤りの文が読まれる見込み
 */
export function FieldFrame({ id, label, hint, error, children }: FieldFrameProps) {
    const hintId = hint === undefined ? undefined : `${id}-hint`;
    const errorId = error === undefined ? undefined : `${id}-error`;
    const describedBy = [hintId, errorId].filter((value) => value !== undefined).join(' ');

    return (
        <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-baseline gap-x-2">
                <label htmlFor={id} className="text-sm font-medium text-label">
                    {label}
                </label>
                {hint !== undefined && (
                    <span id={hintId} className="text-sm text-hint">
                        {hint}
                    </span>
                )}
            </div>
            {children({
                id,
                name: id,
                'aria-describedby': describedBy === '' ? undefined : describedBy,
                'aria-invalid': error !== undefined,
            })}
            {error !== undefined && (
                <p id={errorId} className="text-sm text-destructive">
                    {error}
                </p>
            )}
        </div>
    );
}
