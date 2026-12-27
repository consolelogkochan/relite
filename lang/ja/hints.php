<?php

// 入力欄のラベルの横に出す案内の文。数は規則の定数から入れる（HandleInertiaRequests の inputHints）
return [
    'password' => ':min〜:max文字。空白を除く半角の英数字と記号',
    'display_name' => ':max文字まで',
    'login_id' => ':min〜:max文字。半角の英小文字・数字・_・-',
    'recovery_code' => 'ハイフンは入れても入れなくてもよい',
];
