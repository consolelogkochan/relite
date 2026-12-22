import { Link, usePage } from '@inertiajs/react';

import { CopyButton } from '@/components/copy-button';
import { Button } from '@/components/ui/button';

type RecoveryCodeProps = {
    next: { href: string; label: string };
};

/**
 * 回復コードを1回だけ見せる画面。値は前の要求の flash（recoveryCode）で届き、
 * 読み込み直すと消える（サーバーにも、そのままの値は残っていない）
 */
export default function RecoveryCode({ next }: RecoveryCodeProps) {
    const { flash } = usePage();
    const code = typeof flash.recoveryCode === 'string' ? flash.recoveryCode : null;

    return (
        <>
            <h1 className="text-panel-title font-bold">回復コード</h1>
            {code !== null ? (
                <>
                    <p className="text-sm">
                        パスワードを忘れたときに、この回復コードで再設定します。安全な場所に控えてください。
                    </p>
                    <p
                        className="rounded-lg border border-input px-3 py-2 text-center font-mono text-lg"
                        aria-label="回復コード"
                    >
                        {code}
                    </p>
                    <p className="text-sm font-medium text-destructive">
                        この画面を離れると二度と見られません。
                    </p>
                    <CopyButton text={code} />
                </>
            ) : (
                <p className="text-sm">
                    回復コードは、もう見られません（作ったときに1回だけ見せています）。
                </p>
            )}
            <Button asChild size="lg" className="w-full">
                <Link href={next.href}>{next.label}</Link>
            </Button>
        </>
    );
}
