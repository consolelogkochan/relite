import { CopyButton } from '@/components/copy-button';

type CopyableValueProps = {
    /** 見せてコピーさせる値（回復コード・共有ID・招待コード・仮のパスワード） */
    value: string;
    /** 何の値か。コピーのボタンの読み上げの名前（「〇〇をコピー」）に使う */
    label: string;
};

/**
 * コピーさせる値の見せ方。値を枠の中に入れ、右にコピーのボタンを置く。値を見せる4か所で同じ形にする。
 * 値は区切らずに等幅で見せ、長いときは枠の中で折り返す
 *
 * 値の枠には読み上げの名前を付けない（枠は役目の無い要素で、WAI-ARIA 1.2 では名前を付けてよい役目に入らないため）。
 * 何の値かは、近くの文とコピーのボタンの名前（「〇〇をコピー」）で伝わる
 */
export function CopyableValue({ value, label }: CopyableValueProps) {
    return (
        <div className="flex max-w-full flex-wrap items-center gap-2">
            <span className="min-w-0 rounded-lg border border-input bg-card px-3 py-1.5 font-mono text-lg break-all">
                {value}
            </span>
            <CopyButton text={value} label={label} />
        </div>
    );
}
