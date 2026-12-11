<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            // 管理者が仮のパスワードを発行した日時。空でなければ「パスワードの変更を強制する印」とみなす
            // （App\Models\User::mustChangePassword）。本人が変え終えたら空に戻す。期限は持たない
            $table->timestamp('temporary_password_issued_at')->nullable()->after('recovery_code_hash');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn('temporary_password_issued_at');
        });
    }
};
