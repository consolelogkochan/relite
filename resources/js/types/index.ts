/** HandleInertiaRequests が全ての画面に渡すデータ */
export type SharedProps = {
    auth: {
        user: { name: string } | null;
    };
    /** 管理者にだけ届く（管理者でない人には、このキーそのものが無い） */
    canOpenAdmin?: true;
    /** 入力欄の下に出す案内の文。サーバーが規則の定数から作る（画面には決まりの数を書かない） */
    inputHints: InputHints;
};

/** 入力欄の案内の文（HandleInertiaRequests の inputHints） */
export type InputHints = {
    password: string;
    displayName: string;
    loginId: string;
    recoveryCode: string;
};
