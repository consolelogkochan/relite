import { AuthenticatedLayout } from '@/layouts/authenticated-layout';
import { GuestLayout } from '@/layouts/guest-layout';

export { AuthenticatedLayout, GuestLayout };

/**
 * ページの名前（resources/js/pages のファイルの名前）と外枠の対応。全部のページをここに書く
 * （書き漏れは tests/js/layouts.test.tsx が見つける）。
 * 表に無い名前はログインの前の外枠にする。ログインの後の外枠はメニューと管理者の画面の項目を出すので、
 * 書き漏れたときに出すべきでない入口を見せないほうへ倒す
 */
export const PAGE_LAYOUTS = {
    Dashboard: AuthenticatedLayout,
    Profile: AuthenticatedLayout,
    Admin: AuthenticatedLayout,
    Welcome: GuestLayout,
    Login: GuestLayout,
    Register: GuestLayout,
    PasswordReset: GuestLayout,
    RecoveryCode: GuestLayout,
    // 強制の変更の画面は、ログインしていても、ほかの画面へ入れない間なのでメニューを出さない
    PasswordChange: GuestLayout,
} as const;

/** app.tsx の既定の外枠。ページが自分で layout を指定したときは、そちらが優先される（Inertia の決まり） */
export function layoutFor(name: string) {
    return Object.hasOwn(PAGE_LAYOUTS, name)
        ? PAGE_LAYOUTS[name as keyof typeof PAGE_LAYOUTS]
        : GuestLayout;
}
