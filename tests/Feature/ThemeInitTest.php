<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Foundation\Vite;
use Illuminate\Support\HtmlString;
use Tests\TestCase;

/**
 * 描き始める前に表示（明るい・暗い）の印を付ける処理の置き場所（3-5c）。
 * 処理そのもの（決め方）は tests/js/theme.test.ts が、この文を取り出して動かして見る
 */
class ThemeInitTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        // ビルドの結果に頼らずに、CSS と画面のコードを読む行の位置を見るため、Vite が出す行を印に差し替える
        $this->swap(Vite::class, new class extends Vite
        {
            public function __invoke($entrypoints, $buildDirectory = null)
            {
                return new HtmlString('<!-- vite-assets -->');
            }

            public function reactRefresh(): HtmlString
            {
                return new HtmlString('<!-- vite-react-refresh -->');
            }
        });
    }

    public function test_the_theme_script_is_inline_in_head_before_css_and_page_code(): void
    {
        $html = $this->get('/login')->assertOk()->getContent();
        $this->assertIsString($html);

        $head = strpos($html, '<head>');
        $script = strpos($html, '<script data-theme-init>');
        $refresh = strpos($html, '<!-- vite-react-refresh -->');
        $assets = strpos($html, '<!-- vite-assets -->');
        $headEnd = strpos($html, '</head>');

        $this->assertNotFalse($head);
        $this->assertNotFalse($script);
        $this->assertNotFalse($refresh);
        $this->assertNotFalse($assets);
        $this->assertNotFalse($headEnd);

        // head の中で、CSS と画面のコードを読む行（@viteReactRefresh・@vite）より前
        $this->assertLessThan($script, $head);
        $this->assertLessThan($refresh, $script);
        $this->assertLessThan($assets, $script);
        $this->assertLessThan($headEnd, $assets);

        // 外のファイルを読まない（その場に書く）
        $this->assertSame(1, substr_count($html, '<script data-theme-init>'));
        $this->assertDoesNotMatchRegularExpression('/<script data-theme-init[^>]*\ssrc=/', $html);
        $body = substr($html, $script, (int) strpos($html, '</script>', $script) - $script);
        $this->assertStringContainsString("localStorage.getItem('theme')", $body);
        $this->assertStringContainsString("classList.toggle('dark', dark)", $body);
    }

    public function test_the_theme_script_is_on_pages_after_login_too(): void
    {
        $user = User::factory()->create();

        $html = $this->actingAs($user)->get('/dashboard')->assertOk()->getContent();
        $this->assertIsString($html);
        $this->assertStringContainsString('<script data-theme-init>', $html);
    }
}
