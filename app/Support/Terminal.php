<?php

namespace App\Support;

/**
 * コマンドの入力が端末（TTY）につながっているかを答える。
 * テストで答えを差し替えられるように、コマンドはこのクラスをコンテナから受け取る
 */
class Terminal
{
    public function inputIsInteractive(): bool
    {
        return defined('STDIN') && stream_isatty(STDIN);
    }
}
