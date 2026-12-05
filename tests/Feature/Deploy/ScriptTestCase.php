<?php

namespace Tests\Feature\Deploy;

use PHPUnit\Framework\TestCase;
use Symfony\Component\Process\Process;

/**
 * deploy/ の下のシェルの手順を、一時のフォルダの中で動かすテストの土台。
 * Laravel のアプリは起こさない（手順はアプリの外で動くため）。
 */
abstract class ScriptTestCase extends TestCase
{
    protected string $root;

    protected function setUp(): void
    {
        parent::setUp();

        $this->root = sys_get_temp_dir().'/relite-script-test-'.bin2hex(random_bytes(6));
        mkdir($this->root, 0700, true);
    }

    protected function tearDown(): void
    {
        $this->removeTree($this->root);

        parent::tearDown();
    }

    protected function repoPath(string $path): string
    {
        return dirname(__DIR__, 3).'/'.$path;
    }

    /**
     * @param  list<string>  $command
     * @param  array<string, string>  $env
     */
    protected function runCommand(array $command, array $env = [], ?string $cwd = null): Process
    {
        $process = new Process($command, $cwd ?? $this->root, $env + ['LC_ALL' => 'C.UTF-8'], null, 120);
        $process->run();

        return $process;
    }

    protected function write(string $path, string $contents): void
    {
        if (! is_dir(dirname($path))) {
            mkdir(dirname($path), 0700, true);
        }
        file_put_contents($path, $contents);
    }

    protected function read(string $path): string
    {
        $contents = file_get_contents($path);
        $this->assertIsString($contents, "読めない：{$path}");

        return $contents;
    }

    protected function mode(string $path): string
    {
        clearstatcache();

        return sprintf('%o', fileperms($path) & 0777);
    }

    /**
     * 置ける形の固まりの中身（置くものの一覧どおり）を作る。
     */
    protected function makeBundleTree(string $dir): void
    {
        $this->write("{$dir}/artisan", "<?php\n");
        $this->write("{$dir}/composer.json", (string) json_encode(['require-dev' => ['phpunit/phpunit' => '^12']]));
        $this->write("{$dir}/composer.lock", "{}\n");
        $this->write("{$dir}/app/Example.php", "<?php\n");
        $this->write("{$dir}/bootstrap/app.php", "<?php\n");
        $this->write("{$dir}/bootstrap/cache/packages.php", "<?php return [];\n");
        $this->write("{$dir}/config/app.php", "<?php return [];\n");
        $this->write("{$dir}/database/migrations/example.php", "<?php\n");
        $this->write("{$dir}/lang/ja/auth.php", "<?php return [];\n");
        $this->write("{$dir}/public/index.php", "<?php\n");
        $this->write("{$dir}/public/.htaccess", "RewriteEngine On\n");
        $this->write("{$dir}/public/build/manifest.json", "{}\n");
        $this->write("{$dir}/public/build/assets/app.js", "\n");
        $this->write("{$dir}/resources/views/app.blade.php", "\n");
        $this->write("{$dir}/routes/web.php", "<?php\n");
        $this->write("{$dir}/storage/logs/.gitignore", "*\n!.gitignore\n");
        $this->write("{$dir}/storage/framework/views/.gitignore", "*\n!.gitignore\n");
        $this->write("{$dir}/vendor/autoload.php", "<?php\n");
        $this->write("{$dir}/vendor/composer/installed.json", (string) json_encode(['packages' => [], 'dev' => false]));
        $this->write("{$dir}/vendor/laravel/framework/composer.json", "{}\n");
    }

    protected function removeTree(string $path): void
    {
        if (! file_exists($path) && ! is_link($path)) {
            return;
        }
        // 権限を落としたフォルダも消せるように、持ち主の権限を戻してから消す
        $this->runCommand(['chmod', '-R', 'u+rwX', $path]);
        $this->runCommand(['rm', '-rf', $path]);
    }
}
