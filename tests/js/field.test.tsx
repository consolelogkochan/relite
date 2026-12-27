import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';

import { Field } from '@/components/field';
import { INPUT_CLASS } from '@/components/field-frame';
import { PasswordField } from '@/components/password-field';

afterEach(() => {
    cleanup();
});

/** 使う側が必ず渡す入力欄の属性（value・onChange・autoComplete） */
const input = { value: '', onChange: () => {}, autoComplete: 'off' } as const;

/** 入力欄の aria-describedby が指す要素の文（指す id が無ければ null） */
function described(element: HTMLElement) {
    return (element.getAttribute('aria-describedby') ?? '')
        .split(' ')
        .filter((id) => id !== '')
        .map((id) => document.getElementById(id)?.textContent ?? null);
}

// 3-5b3 の一覧の2・3
test('案内の文はラベルの横に、括弧を付けずに案内の色で出て、入力欄の aria-describedby が案内の文を指す', () => {
    render(<Field id="name" label="表示の名前" hint="50文字まで" {...input} />);
    const field = screen.getByLabelText('表示の名前');
    const label = document.querySelector('label[for="name"]');
    const hint = document.getElementById('name-hint');

    // ラベルの要素の文は短い名前だけで、案内の文はラベルの要素の外
    expect(label?.textContent).toBe('表示の名前');
    expect(label?.contains(hint)).toBe(false);

    // ラベルの横に、括弧も印も無い案内の色の文。ラベルとの間は gap-x-2 で、ラベルの行は折り返せる
    expect(label?.nextElementSibling).toBe(hint);
    expect(hint?.textContent).toBe('50文字まで');
    expect(hint?.className).toBe('text-sm text-hint');
    expect(hint?.children).toHaveLength(0);
    expect(label?.parentElement?.className.split(' ')).toEqual(
        expect.arrayContaining(['flex-wrap', 'gap-x-2']),
    );

    // 並びは「ラベル・案内の文 → 入力欄」
    expect(label?.parentElement?.nextElementSibling).toBe(field);
    expect(field.nextElementSibling).toBeNull();

    // 指す先の文は案内の文そのもの
    expect(field.getAttribute('aria-describedby')).toBe('name-hint');
    expect(described(field)).toEqual(['50文字まで']);
    expect(field.getAttribute('aria-invalid')).toBe('false');
});

// 3-5b3 の一覧の3
test('案内の文も誤りの文も無ければ、aria-describedby を付けない（無い id を指さない）', () => {
    render(<Field id="login_id" label="ログインID" {...input} />);
    const field = screen.getByLabelText('ログインID');

    expect(field.hasAttribute('aria-describedby')).toBe(false);
    expect(document.querySelector('label[for="login_id"]')?.nextElementSibling).toBeNull();
    expect(field.nextElementSibling).toBeNull();
});

// 3-5b3 の一覧の4
test('誤りがあると、誤りの文が1つ出て、aria-invalid が真になり、aria-describedby に案内の文の後に誤りの文が入る。誤りが消えると外れる', () => {
    const { rerender } = render(
        <Field
            id="name"
            label="表示の名前"
            hint="50文字まで"
            error="表示の名前を入れてください。"
            {...input}
        />,
    );
    const field = screen.getByLabelText('表示の名前');

    expect(field.getAttribute('aria-invalid')).toBe('true');
    expect(field.getAttribute('aria-describedby')).toBe('name-hint name-error');
    expect(described(field)).toEqual(['50文字まで', '表示の名前を入れてください。']);
    expect(screen.getAllByText('表示の名前を入れてください。')).toHaveLength(1);
    expect(screen.getByText('表示の名前を入れてください。').className).toBe(
        'text-sm text-destructive',
    );
    // 誤りの文は入力欄の下
    expect(field.nextElementSibling).toBe(screen.getByText('表示の名前を入れてください。'));

    rerender(<Field id="name" label="表示の名前" hint="50文字まで" {...input} />);
    expect(field.getAttribute('aria-invalid')).toBe('false');
    expect(field.getAttribute('aria-describedby')).toBe('name-hint');
    expect(document.getElementById('name-error')).toBeNull();
});

// 3-5b3 の一覧の4
test('案内の文が無い欄に誤りがあると、aria-describedby は誤りの文だけを指す', () => {
    render(
        <Field id="login_id" label="ログインID" error="ログインIDを入れてください。" {...input} />,
    );
    const field = screen.getByLabelText('ログインID');

    expect(field.getAttribute('aria-describedby')).toBe('login_id-error');
    expect(described(field)).toEqual(['ログインIDを入れてください。']);
});

// 3-5b3 の一覧の3・4（パスワードの欄も同じ土台でつながる）
test('パスワードの欄も、案内の文と誤りの文が同じ形でつながる', () => {
    render(
        <PasswordField
            id="password"
            label="パスワード"
            hint="8〜72文字"
            error="パスワードは8文字以上で入れてください。"
            {...input}
        />,
    );
    const field = screen.getByLabelText('パスワード');

    expect(field.getAttribute('aria-invalid')).toBe('true');
    expect(described(field)).toEqual(['8〜72文字', 'パスワードは8文字以上で入れてください。']);
    expect(document.querySelector('label[for="password"]')?.nextElementSibling?.textContent).toBe(
        '8〜72文字',
    );
});

// 3-5b3 の一覧の1・5
test('Field と PasswordField は、ラベル・入力欄の字（15px の本文の段）・誤りの文の形が同じ', () => {
    render(
        <>
            <Field id="name" label="表示の名前" error="誤り1" {...input} />
            <PasswordField id="password" label="パスワード" error="誤り2" {...input} />
        </>,
    );
    const name = screen.getByLabelText('表示の名前');
    const password = screen.getByLabelText('パスワード');

    expect(name.className).toBe(INPUT_CLASS);
    expect(password.className).toBe(`${INPUT_CLASS} pr-10`);
    expect(INPUT_CLASS.split(' ')).toContain('text-body');
    expect(INPUT_CLASS.split(' ')).not.toContain('text-sm');
    expect(screen.getByText('表示の名前').className).toBe(screen.getByText('パスワード').className);
    expect(screen.getByText('誤り1').className).toBe(screen.getByText('誤り2').className);
});

// 3-5b3 の一覧の4：受け取る入力欄の属性は value・onChange・autoComplete の3つだけ（型の検査で確かめる）
test('Field と PasswordField は、3つのほかの入力欄の属性を受け取らず、3つは必須', () => {
    render(
        <>
            {/* @ts-expect-error 3つのほかの属性は渡せない */}
            <Field id="a" label="a" {...input} placeholder="x" />
            {/* @ts-expect-error 3つのほかの属性は渡せない */}
            <PasswordField id="b" label="b" {...input} placeholder="x" />
            {/* @ts-expect-error autoComplete は必須 */}
            <Field id="c" label="c" value="" onChange={() => {}} />
            {/* @ts-expect-error value は必須 */}
            <PasswordField id="d" label="d" onChange={() => {}} autoComplete="off" />
        </>,
    );

    expect(screen.getAllByRole('textbox')).toHaveLength(2);
});

// 3-5b3 の一覧の3（3-5b3-05）：確認の欄のラベルの「（確認）」は今のまま。括弧はラベルの名前だけが使う
test('確認の欄のラベルは「（確認）」を含み、案内の文は括弧を含まない', () => {
    render(
        <>
            <PasswordField id="password" label="パスワード" hint="8〜72文字" {...input} />
            <PasswordField id="password_confirmation" label="パスワード（確認）" {...input} />
        </>,
    );

    expect(document.querySelector('label[for="password_confirmation"]')?.textContent).toBe(
        'パスワード（確認）',
    );
    expect(document.getElementById('password-hint')?.textContent).not.toMatch(/[（）()]/);
    expect(document.querySelectorAll('[aria-hidden="true"]:not(svg)')).toHaveLength(0);
});
