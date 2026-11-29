import { Link, usePage } from '@inertiajs/react';

import { Button } from '@/components/ui/button';
import type { SharedProps } from '@/types';

type DashboardProps = {
    /** 管理者にだけ届く（管理者でない人には、この値そのものが渡らない） */
    canOpenAdmin?: boolean;
};

export default function Dashboard({ canOpenAdmin = false }: DashboardProps) {
    const { auth } = usePage<SharedProps>().props;

    return (
        <main className="mx-auto flex min-h-screen max-w-3xl flex-col gap-6 px-4 py-8">
            <header className="flex items-center justify-between">
                <h1 className="text-2xl font-semibold">ReLite</h1>
                <div className="flex items-center gap-3">
                    <span className="text-sm">{auth.user?.name}</span>
                    <Button asChild variant="outline">
                        <Link href="/logout" method="post" as="button">
                            ログアウト
                        </Link>
                    </Button>
                </div>
            </header>
            {canOpenAdmin && (
                <nav>
                    <Link href="/admin" className="text-sm underline">
                        管理者の画面
                    </Link>
                </nav>
            )}
        </main>
    );
}
