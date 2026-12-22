import { cn } from '@/lib/utils';

/** ReLite の印（主の色の角丸の四角）。飾りなので読み上げでは隠す（名前は横の「ReLite」の文字で伝える） */
export function BrandMark({ className }: { className?: string }) {
    return <span aria-hidden="true" className={cn('shrink-0 rounded-md bg-primary', className)} />;
}
