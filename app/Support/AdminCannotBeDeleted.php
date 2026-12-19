<?php

namespace App\Support;

use RuntimeException;

/**
 * 管理者を消そうとしたときに UserDeletion が投げる（管理者を外す・消すのは、管理者の機能を広げるカードで決める）
 */
final class AdminCannotBeDeleted extends RuntimeException
{
    public function __construct()
    {
        parent::__construct('管理者は消せません。');
    }
}
