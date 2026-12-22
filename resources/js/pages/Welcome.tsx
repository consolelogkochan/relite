import { Link, usePage } from '@inertiajs/react';

import { Button } from '@/components/ui/button';
import type { SharedProps } from '@/types';

export default function Welcome() {
    const { auth } = usePage<SharedProps>().props;

    return (
        <>
            <h1 className="text-panel-title font-bold">ようこそ</h1>
            {auth.user !== null ? (
                <Button asChild size="lg" className="w-full">
                    <Link href="/dashboard">ボードへ</Link>
                </Button>
            ) : (
                <div className="flex gap-2">
                    <Button asChild size="lg" className="flex-1">
                        <Link href="/login">ログイン</Link>
                    </Button>
                    <Button asChild variant="outline" size="lg" className="flex-1">
                        <Link href="/register">登録</Link>
                    </Button>
                </div>
            )}
        </>
    );
}
