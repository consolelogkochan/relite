<?php

return [
    // ログインID が無いときとパスワードが違うときで、同じ文にする
    'failed' => 'ログインIDかパスワードが違います。',
    'throttle' => 'ログインの失敗が続きました。:minutes分後にもう一度お試しください。',
    'invitation_unusable' => 'この招待コードは使えません。',
    // ログインID が無いときと回復コードが違うときで、同じ文にする
    'reset_failed' => 'ログインIDか回復コードが違います。',
    'reset_throttle' => '再設定の失敗が続きました。:minutes分後にもう一度お試しください。',
    'reset_done' => 'パスワードを再設定しました。新しいパスワードでログインしてください。',
    // 仮のパスワードの後に変えるとき
    'password_same_as_temporary' => '仮のパスワードと同じパスワードにはできません。',
    // プロフィールの画面から、ふだん変えるとき
    'password_same_as_current' => '今のパスワードと同じパスワードにはできません。',
    'current_password_wrong' => '今のパスワードが違います。',
    'password_change_throttle' => '今のパスワードの間違いが続きました。:minutes分後にもう一度お試しください。',
    // パスワードに使える文字（App\Rules\PasswordCharacters）
    'password_characters' => 'パスワードに使えるのは、半角の英数字と記号です（空白は使えません）。',
];
