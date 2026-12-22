import { Link } from '@inertiajs/react';

import { PasswordChangeForm } from '@/components/password-change-form';

type PasswordChangeProps = {
    /** 今のパスワードの欄を出すか。この画面に来るのは仮のパスワードの印が立っている人だけなので、サーバーは false を渡す */
    requiresCurrentPassword?: boolean;
};

/**
 * パスワードの変更を強制する画面。仮のパスワードでログインした人だけが来る（変えるまで、ほかの画面には入れない）。
 * 今のパスワードは尋ねない。変えると、回復コードを作り直して見せ、新しいパスワードでログインし直してもらう
 */
export default function PasswordChange({ requiresCurrentPassword = false }: PasswordChangeProps) {
    return (
        <>
            <h1 className="text-panel-title font-bold">パスワードの変更</h1>
            <p className="text-sm text-muted-foreground">
                仮のパスワードでログインしました。新しいパスワードを決めるまで、ほかの画面は使えません。
                変えると、回復コードを新しく作り直して1回だけ見せます。その後、新しいパスワードでログインし直してください。
            </p>
            <PasswordChangeForm requiresCurrentPassword={requiresCurrentPassword} />
            <p className="text-sm">
                <Link
                    href="/logout"
                    method="post"
                    as="button"
                    className="text-link underline hover:text-link-hover"
                >
                    ログアウト
                </Link>
            </p>
        </>
    );
}
