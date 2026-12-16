import { usePage } from '@inertiajs/react';

import { AvatarMenu } from '@/components/avatar-menu';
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
                    <AvatarMenu name={auth.user?.name ?? ''} canOpenAdmin={canOpenAdmin} />
                </div>
            </header>
        </main>
    );
}
