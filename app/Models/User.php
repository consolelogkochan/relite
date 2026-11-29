<?php

namespace App\Models;

use App\Support\RandomCode;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;

#[Fillable(['name', 'login_id', 'password'])]
#[Hidden(['password', 'remember_token', 'recovery_code_hash'])]
class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, Notifiable;

    /** 共有ID の長さ */
    public const SHARE_ID_LENGTH = 12;

    /**
     * モデルの既定の値。作ったばかりで読み直していないモデルでも、管理者でない（false）にする
     * （列の既定の値はデータベースの側にしか無く、読み直すまでモデルに入らないため）
     *
     * @var array<string, mixed>
     */
    protected $attributes = [
        'is_admin' => false,
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'password' => 'hashed',
            'is_admin' => 'boolean',
            'guest_expires_at' => 'datetime',
        ];
    }

    protected static function booted(): void
    {
        // 利用者を作るとき、共有ID が空なら作って入れる。
        // 作る前はまだ値が無いことがあるので、属性の生の値（型は mixed）で見る
        static::creating(function (User $user): void {
            if (blank($user->getAttribute('share_id'))) {
                $user->share_id = static::newUniqueShareId();
            }
        });
    }

    /**
     * ゲストかどうか。ゲストの期限が入っていればゲスト
     */
    public function isGuest(): bool
    {
        return $this->guest_expires_at !== null;
    }

    /**
     * 登録に使った招待コード（招待コードの側の user_id で引く。登録の前に作られた利用者には無い）
     *
     * @return HasOne<InvitationCode, $this>
     */
    public function invitationCode(): HasOne
    {
        return $this->hasOne(InvitationCode::class);
    }

    /**
     * 共有ID を作り直して保存する。前の値は使えなくなる
     */
    public function regenerateShareId(): void
    {
        $this->share_id = static::newUniqueShareId();
        $this->save();
    }

    /**
     * 小文字の英字と数字で、まだ使われていない共有ID を作る（文字の選び方は App\Support\RandomCode）
     */
    public static function newUniqueShareId(): string
    {
        return RandomCode::unique(
            self::SHARE_ID_LENGTH,
            fn (string $candidate): bool => static::query()->where('share_id', $candidate)->exists(),
            '共有ID',
        );
    }
}
