<?php

namespace Tests\Feature;

use App\Http\Requests\Auth\RegisterRequest;
use App\Models\User;
use App\Rules\DisplayName;
use App\Rules\LoginId;
use App\Rules\PasswordPolicy;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/**
 * 入力欄の下に出す案内の文（共有データ inputHints）。数は、サーバーが確かめに使う規則の定数から入る
 */
class InputHintsTest extends TestCase
{
    use RefreshDatabase;

    /**
     * 期待する文は、規則の定数から作る（定数を変えたら、案内の文も一緒に変わることを確かめる）
     *
     * @return array{password: string, displayName: string, loginId: string, recoveryCode: string}
     */
    private function expectedHints(): array
    {
        return [
            'password' => PasswordPolicy::MIN_LENGTH.'〜'.PasswordPolicy::MAX_LENGTH.'文字。空白を除く半角の英数字と記号',
            'displayName' => DisplayName::MAX_LENGTH.'文字まで',
            'loginId' => LoginId::MIN_LENGTH.'〜'.LoginId::MAX_LENGTH.'文字。半角の英小文字・数字・_・-',
            'recoveryCode' => 'ハイフンは入れても入れなくてもよい',
        ];
    }

    // 3-5b3 の一覧の6・12
    public function test_the_hints_are_shared_with_the_pages_before_login(): void
    {
        foreach (['/login', '/register', '/password/reset'] as $path) {
            $this->get($path)
                ->assertOk()
                ->assertInertia(fn (Assert $page) => $page->where('inputHints', $this->expectedHints()));
        }
    }

    // 3-5b3 の一覧の6・12
    public function test_the_hints_are_shared_with_the_pages_after_login(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)->get('/profile')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Profile')
                ->where('inputHints', $this->expectedHints()));
    }

    // 3-5b3 の一覧の8：登録のログインID の規則は、LoginId の置き場から使う（重ならないことの確かめは登録が足す）
    public function test_registration_uses_the_login_id_rules(): void
    {
        $rules = (new RegisterRequest)->rules();

        $this->assertSame([...LoginId::rules(), 'unique:users,login_id'], $rules['login_id']);
        $this->assertSame(
            ['required', 'string', 'min:'.LoginId::MIN_LENGTH, 'max:'.LoginId::MAX_LENGTH, 'regex:'.LoginId::PATTERN],
            LoginId::rules(),
        );
    }
}
