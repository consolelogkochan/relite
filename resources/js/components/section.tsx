import { useId, type ReactNode } from 'react';

type SectionProps = {
    /** 区画の見出し（区画の名前として読み上げる） */
    title: string;
    /** 見出しの右に置く操作（区画全体に掛かるボタンなど。要るときだけ） */
    action?: ReactNode;
    children: ReactNode;
};

/**
 * ページの中の区画（白い箱）。箱の形と、頭の行（左に見出し、右に操作）はここで決める。
 * 幅はページの器が決めるので、className は受け取らない。
 * 見出しを区画の名前として結ぶ（aria-labelledby）ので、読み上げでは名前つきの区画（region）になる
 */
export function Section({ title, action, children }: SectionProps) {
    const titleId = useId();

    return (
        <section
            aria-labelledby={titleId}
            className="flex flex-col gap-4 rounded-section border bg-card p-6 shadow-section"
        >
            {/* 狭い画面で見出しと操作が1行に収まらなければ、操作を次の行へ折り返す */}
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                <h2 id={titleId} className="text-section-title font-semibold">
                    {title}
                </h2>
                {action}
            </div>
            {children}
        </section>
    );
}
