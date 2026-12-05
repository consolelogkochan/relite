<?php

namespace Tests\Feature\Deploy;

use PHPUnit\Framework\Attributes\DataProvider;
use Symfony\Component\Process\Process;

/**
 * Release のジョブの中の確かめ（deploy/release/ の手順）。
 */
class ReleaseScriptsTest extends ScriptTestCase
{
    /**
     * main の上のコミット A（タグ r20261203-1）と、main に無いコミット B（タグ r20261203-2）を持つリポジトリを作る。
     */
    private function makeRepository(): string
    {
        $repo = "{$this->root}/repo";
        mkdir($repo);
        $git = fn (string ...$args) => $this->runCommand(['git', '-c', 'user.name=test', '-c', 'user.email=test@example.invalid', ...array_values($args)], [], $repo);

        $git('init', '-q', '-b', 'main');
        $git('commit', '-q', '--allow-empty', '-m', 'A');
        $git('tag', 'r20261203-1');
        $git('tag', 'v1');
        $git('switch', '-q', '-c', 'side');
        $git('commit', '-q', '--allow-empty', '-m', 'B');
        $git('tag', 'r20261203-2');
        $git('switch', '-q', 'main');
        $git('commit', '-q', '--allow-empty', '-m', 'C');

        return $repo;
    }

    private function checkTag(string $repo, string $tag): Process
    {
        $this->runCommand(['git', 'checkout', '-q', '--detach', $tag], [], $repo);

        return $this->runCommand(['bash', $this->repoPath('deploy/release/check-tag.sh'), $tag, 'main'], [], $repo);
    }

    public function test_a_tag_on_main_passes_and_prints_its_commit(): void
    {
        $repo = $this->makeRepository();

        $result = $this->checkTag($repo, 'r20261203-1');

        $this->assertSame(0, $result->getExitCode(), $result->getErrorOutput());
        $commit = trim($this->runCommand(['git', 'rev-parse', 'r20261203-1^{commit}'], [], $repo)->getOutput());
        $this->assertSame($commit, trim($result->getOutput()));
    }

    public function test_a_tag_not_on_main_fails(): void
    {
        $repo = $this->makeRepository();

        $result = $this->checkTag($repo, 'r20261203-2');

        $this->assertSame(1, $result->getExitCode());
        $this->assertStringContainsString('main の上にありません', $result->getErrorOutput());
        $this->assertSame('', $result->getOutput());
    }

    public function test_a_tag_of_the_wrong_form_fails(): void
    {
        $repo = $this->makeRepository();

        $result = $this->checkTag($repo, 'v1');

        $this->assertSame(1, $result->getExitCode());
        $this->assertStringContainsString('rYYYYMMDD-N ではありません', $result->getErrorOutput());
    }

    public function test_a_bundle_of_only_the_listed_things_passes(): void
    {
        $this->makeBundleTree("{$this->root}/bundle");

        $result = $this->runCommand(['bash', $this->repoPath('deploy/release/check-bundle.sh'), "{$this->root}/bundle"]);

        $this->assertSame(0, $result->getExitCode(), $result->getErrorOutput());
    }

    /**
     * @return array<string, array{\Closure(string): void, string}>
     */
    public static function brokenBundles(): array
    {
        $put = static function (string $path, string $contents = "x\n"): void {
            if (! is_dir(dirname($path))) {
                mkdir(dirname($path), 0700, true);
            }
            file_put_contents($path, $contents);
        };

        return [
            '.env が紛れた' => [fn (string $d) => $put("{$d}/config/.env.backup"), '.env で始まる名前'],
            '一番上に .env' => [fn (string $d) => $put("{$d}/.env"), '.env で始まる名前'],
            '秘密鍵の形（id_ed25519）' => [fn (string $d) => $put("{$d}/app/id_ed25519"), '鍵のファイルの形'],
            '秘密鍵の形（*.pem）' => [fn (string $d) => $put("{$d}/vendor/x/server.pem"), '鍵のファイルの形'],
            '秘密鍵の形（*.key）' => [fn (string $d) => $put("{$d}/storage/oauth-private.key"), '鍵のファイルの形'],
            'tests/ がある' => [fn (string $d) => $put("{$d}/tests/ExampleTest.php"), 'tests/ がある'],
            'node_modules/ がある' => [fn (string $d) => $put("{$d}/public/node_modules/x.js"), 'node_modules/ がある'],
            'storage/ にファイル' => [fn (string $d) => $put("{$d}/storage/logs/laravel.log"), 'storage/ の下に .gitignore のほかのファイル'],
            'vendor が開発の部品つき' => [fn (string $d) => $put("{$d}/vendor/composer/installed.json", (string) json_encode(['packages' => [], 'dev' => true])), 'dev が false ではない'],
            'require-dev の部品のフォルダ' => [fn (string $d) => $put("{$d}/vendor/phpunit/phpunit/composer.json"), 'require-dev の部品のフォルダ'],
            'manifest.json が無い' => [static function (string $d): void {
                unlink("{$d}/public/build/manifest.json");
            }, 'manifest.json が無い'],
            'public/hot がある' => [fn (string $d) => $put("{$d}/public/hot", 'http://localhost:5174'), 'public/hot がある'],
            '一覧に無いもの（package.json）' => [fn (string $d) => $put("{$d}/package.json", '{}'), '一覧に無いものが一番上にある'],
            'resources/js が紛れた' => [fn (string $d) => $put("{$d}/resources/js/app.tsx"), 'views のほかのもの'],
        ];
    }

    /**
     * @param  \Closure(string): void  $break
     */
    #[DataProvider('brokenBundles')]
    public function test_a_bundle_with_something_out_of_place_fails(\Closure $break, string $message): void
    {
        $this->makeBundleTree("{$this->root}/bundle");
        $break("{$this->root}/bundle");

        $result = $this->runCommand(['bash', $this->repoPath('deploy/release/check-bundle.sh'), "{$this->root}/bundle"]);

        $this->assertSame(1, $result->getExitCode());
        $this->assertStringContainsString($message, $result->getErrorOutput());
    }

    public function test_assemble_copies_only_the_listed_things(): void
    {
        $src = "{$this->root}/src";
        $this->makeBundleTree($src);
        // 作ったリポジトリにはあるが、置かないもの
        $this->write("{$src}/.env", "APP_KEY=secret\n");
        $this->write("{$src}/tests/ExampleTest.php", "<?php\n");
        $this->write("{$src}/node_modules/x/index.js", "\n");
        $this->write("{$src}/resources/js/app.tsx", "\n");
        $this->write("{$src}/resources/css/app.css", "\n");
        $this->write("{$src}/storage/logs/laravel.log", "log\n");
        $this->write("{$src}/bootstrap/cache/config.php", "<?php return [];\n");
        $this->write("{$src}/package.json", "{}\n");
        $this->write("{$src}/.github/workflows/ci.yml", "\n");

        $assemble = $this->runCommand(['bash', $this->repoPath('deploy/release/assemble.sh'), $src, "{$this->root}/bundle"]);
        $this->assertSame(0, $assemble->getExitCode(), $assemble->getErrorOutput());

        $check = $this->runCommand(['bash', $this->repoPath('deploy/release/check-bundle.sh'), "{$this->root}/bundle"]);
        $this->assertSame(0, $check->getExitCode(), $check->getErrorOutput());

        $this->assertFileExists("{$this->root}/bundle/bootstrap/cache/packages.php");
        $this->assertFileDoesNotExist("{$this->root}/bundle/bootstrap/cache/config.php");
        $this->assertFileExists("{$this->root}/bundle/storage/logs/.gitignore");
        $this->assertFileExists("{$this->root}/bundle/public/build/manifest.json");
        $this->assertFileExists("{$this->root}/bundle/resources/views/app.blade.php");
    }

    public function test_pack_writes_the_bundle_with_owner_0_0_and_a_sha256_line(): void
    {
        $this->makeBundleTree("{$this->root}/bundle");

        $result = $this->runCommand(['bash', $this->repoPath('deploy/release/pack.sh'), "{$this->root}/bundle", 'r20261203-1', "{$this->root}/out"]);

        $this->assertSame(0, $result->getExitCode(), $result->getErrorOutput());
        $tarball = "{$this->root}/out/relite-r20261203-1.tar.gz";
        $this->assertSame(hash_file('sha256', $tarball)."  relite-r20261203-1.tar.gz\n", $this->read("{$tarball}.sha256"));

        $listing = $this->runCommand(['tar', '--numeric-owner', '-tvzf', $tarball])->getOutput();
        foreach (array_filter(explode("\n", $listing)) as $line) {
            $this->assertMatchesRegularExpression('#^\S+ 0/0 #', $line);
        }
        $this->assertStringContainsString('./public/build/manifest.json', $listing);
    }
}
