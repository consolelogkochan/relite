<?php

namespace Tests\Feature;

use App\Models\InvitationCode;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class AdminPageTest extends TestCase
{
    use RefreshDatabase;

    // 一覧の9
    public function test_guests_are_sent_to_the_login_page_from_the_admin_page_and_the_create_entry(): void
    {
        $this->get('/admin')->assertRedirect('/login');
        $this->post('/admin/invitation-codes')->assertRedirect('/login');

        $this->assertSame(0, InvitationCode::query()->count());
    }

    // 一覧の10
    public function test_non_admins_get_403_and_no_code_is_made(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)->get('/admin')->assertForbidden();
        $this->actingAs($user)->post('/admin/invitation-codes')->assertForbidden();

        $this->assertSame(0, InvitationCode::query()->count());
    }

    // 一覧の11
    public function test_admins_can_open_the_admin_page(): void
    {
        $this->actingAs(User::factory()->admin()->create())->get('/admin')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('Admin'));
    }

    // 一覧の12（サーバーの側）。3-5a の一覧の4・5：外枠のメニューはどの画面にも出るので、共有データで渡す
    public function test_the_admin_link_value_is_shared_on_every_page_with_admins(): void
    {
        $admin = User::factory()->admin()->create();

        foreach (['/dashboard' => 'Dashboard', '/profile' => 'Profile', '/admin' => 'Admin'] as $url => $component) {
            $this->actingAs($admin)->get($url)
                ->assertOk()
                ->assertInertia(fn (Assert $page) => $page->component($component)->where('canOpenAdmin', true));
        }
    }

    // 3-5a の一覧の5。共有データは Inertia の ResponseFactory（アプリに1つ）に足していく形で、
    // 同じテストの中で管理者の要求の後に送ると前のキーが残るため、管理者のテストと分ける
    public function test_the_admin_link_value_is_not_shared_with_users_who_are_not_admins(): void
    {
        $user = User::factory()->create();

        foreach (['/dashboard' => 'Dashboard', '/profile' => 'Profile'] as $url => $component) {
            $this->actingAs($user)->get($url)
                ->assertOk()
                ->assertInertia(fn (Assert $page) => $page->component($component)->missing('canOpenAdmin'));
        }
    }

    // 3-5a の一覧の5：ログインしていない人の画面にも、キーそのものが無い
    public function test_the_admin_link_value_is_not_shared_with_guests(): void
    {
        foreach (['/' => 'Welcome', '/login' => 'Login', '/register' => 'Register'] as $url => $component) {
            $this->get($url)
                ->assertOk()
                ->assertInertia(fn (Assert $page) => $page->component($component)->missing('canOpenAdmin'));
        }
    }

    // 一覧の13
    public function test_creating_a_code_adds_one_unused_code_and_shows_the_message(): void
    {
        $admin = User::factory()->admin()->create();
        $used = InvitationCode::factory()->used()->create();

        $this->actingAs($admin)->post('/admin/invitation-codes')->assertRedirect('/admin');

        $this->assertSame(1, InvitationCode::query()->whereNull('used_at')->count());
        $created = InvitationCode::query()->whereNull('used_at')->sole();

        $this->actingAs($admin)->get('/admin')
            ->assertInertia(fn (Assert $page) => $page
                ->component('Admin')
                ->hasFlash('status', '招待コードを作りました。')
                // 使用済みのコード（$used）は出ず、作った1つだけが出る
                ->where('invitationCodes', [
                    ['code' => $created->code, 'createdAt' => $created->created_at?->toDateString()],
                ]));
        $this->assertNotSame($used->code, $created->code);
    }

    public function test_unused_codes_are_listed_newest_first(): void
    {
        $older = InvitationCode::factory()->create(['created_at' => Carbon::parse('2026-11-01 09:00:00')]);
        $newer = InvitationCode::factory()->create(['created_at' => Carbon::parse('2026-11-02 09:00:00')]);

        $this->actingAs(User::factory()->admin()->create())->get('/admin')
            ->assertInertia(fn (Assert $page) => $page
                ->where('invitationCodes', [
                    ['code' => $newer->code, 'createdAt' => '2026-11-02'],
                    ['code' => $older->code, 'createdAt' => '2026-11-01'],
                ]));
    }

    // 一覧の15
    public function test_guests_are_not_in_the_user_list(): void
    {
        $admin = User::factory()->admin()->create(['login_id' => 'boss']);
        User::factory()->guest()->create(['login_id' => 'guest1']);

        $this->actingAs($admin)->get('/admin')
            ->assertInertia(fn (Assert $page) => $page
                ->has('users', 1)
                ->where('users.0.loginId', 'boss'));
    }

    // 一覧の16
    public function test_the_user_list_has_the_columns_newest_first_and_no_hashes(): void
    {
        $admin = User::factory()->admin()->withRecoveryCode('abcd1234efgh5678')->create([
            'login_id' => 'boss',
            'name' => '管理者さん',
            'created_at' => Carbon::parse('2026-11-01 09:00:00'),
        ]);
        $member = User::factory()->create([
            'login_id' => 'taro',
            'name' => '太郎',
            'created_at' => Carbon::parse('2026-11-03 09:00:00'),
        ]);
        $code = InvitationCode::factory()->create(['used_at' => now(), 'user_id' => $member->id]);

        $this->actingAs($admin)->get('/admin')
            ->assertInertia(fn (Assert $page) => $page
                ->where('users', [
                    [
                        'loginId' => 'taro',
                        'name' => '太郎',
                        'isAdmin' => false,
                        'hasRecoveryCode' => false,
                        'invitationCode' => $code->code,
                        'createdAt' => '2026-11-03',
                        'temporaryPasswordIssuedAt' => null,
                    ],
                    [
                        'loginId' => 'boss',
                        'name' => '管理者さん',
                        'isAdmin' => true,
                        'hasRecoveryCode' => true,
                        'invitationCode' => null,
                        'createdAt' => '2026-11-01',
                        'temporaryPasswordIssuedAt' => null,
                    ],
                ]));
    }
}
