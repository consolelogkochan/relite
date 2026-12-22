/** HandleInertiaRequests が全ての画面に渡すデータ */
export type SharedProps = {
    auth: {
        user: { name: string } | null;
    };
    /** 管理者にだけ届く（管理者でない人には、このキーそのものが無い） */
    canOpenAdmin?: true;
};
