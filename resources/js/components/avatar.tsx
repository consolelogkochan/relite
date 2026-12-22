import { cn } from '@/lib/utils';

type AvatarProps = {
    /** 表示の名前。画像が無いときは、頭の1文字を出す */
    name: string;
    /** 画像の場所。渡せば、頭の1文字の代わりに画像を出す（アバターの画像の受け取りは、まだ作っていない） */
    imageUrl?: string | null;
    /** 器の大きさ（sm：ヘッダーのメニューのボタン、lg：プロフィールの画面） */
    size?: 'sm' | 'lg';
};

const SIZE_CLASSES = {
    sm: 'size-9 text-sm',
    lg: 'size-20 text-3xl',
} as const;

/**
 * 表示の名前の頭の1文字。絵文字のように2つの符号に分かれる文字も、1文字として取る（Array.from は符号の位置で分ける）
 */
export function initialOf(name: string): string {
    return Array.from(name.trim())[0] ?? '?';
}

/**
 * アバターを入れる丸い器。今は表示の名前の頭の1文字を出し、画像の場所を渡せば画像に替わる。
 * 器そのものは読み上げで飛ばす（読み上げの名前は、器を包むボタンなどの側で付ける）。
 * 器そのものは押しても何も起きない（押せる形にするのは、包む側）
 */
export function Avatar({ name, imageUrl = null, size = 'sm' }: AvatarProps) {
    return (
        <span
            aria-hidden="true"
            data-size={size}
            className={cn(
                'inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-avatar font-semibold text-avatar-foreground',
                SIZE_CLASSES[size],
            )}
        >
            {imageUrl !== null ? (
                <img src={imageUrl} alt="" className="size-full object-cover" />
            ) : (
                initialOf(name)
            )}
        </span>
    );
}
