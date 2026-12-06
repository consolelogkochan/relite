<?php

namespace Tests\Feature\Deploy;

use PHPUnit\Framework\Attributes\DataProvider;
use Symfony\Component\Process\ExecutableFinder;
use Symfony\Component\Process\Process;

/**
 * サーバーの置く手順（deploy/deploy.sh）を、偽の並び・偽の Release・偽の artisan・偽の公開の URL で動かす。
 */
class DeployScriptTest extends ScriptTestCase
{
    private const string TAG = 'r20261203-1';

    private const string VERSION = '3（2026-12-05）';

    /**
     * 本番のサーバーにあると確かめたコマンド（2026-12-05、人の確かめ）。PHP は偽物（bin/php）を使う
     */
    private const array SERVER_COMMANDS = [
        'bash', 'env', 'readlink', 'basename', 'find', 'sort', 'awk', 'ln', 'chmod',
        'mkdir', 'rmdir', 'rm', 'mv', 'cat', 'curl', 'tar', 'gzip',
    ];

    /**
     * 本番のサーバーの bash（4.2.46）で動くと確かめた書き方（2026-12-05、人の確かめ）。/tmp は 1777
     */
    private const array SERVER_SYNTAX_WORKS = [
        'パイプ（|）', 'コマンド置換（$(…)）', 'ヒアストリング（<<<）', 'ヒアドキュメント（<<EOF）',
    ];

    /**
     * 本番のサーバーで動かない書き方（/dev/fd も /proc/self/fd も無いため）。deploy.sh に入っていたら落とす
     */
    private const array SERVER_SYNTAX_FAILS = [
        'プロセス置換（入力）' => '<(',
        'プロセス置換（出力）' => '>(',
    ];

    private string $home;

    private string $releaseUrl;

    private string $artisanLog;

    private string $statusFile;

    private string $aboutFile;

    private ?Process $server = null;

    private string $checkUrl;

    protected function setUp(): void
    {
        parent::setUp();

        $this->home = "{$this->root}/home";
        $this->artisanLog = "{$this->root}/artisan.log";
        $this->statusFile = "{$this->root}/status";
        $this->aboutFile = "{$this->root}/about.json";
        mkdir("{$this->root}/tmp");

        // 今の本番と同じ形の並び（手で置いた版 7fe45fe が current）
        $this->makeRelease('7fe45fe');
        $this->write("{$this->home}/relite/shared/.env", "APP_ENV=production\n");
        mkdir("{$this->home}/relite/shared/storage", 0700, true);
        symlink('releases/7fe45fe', "{$this->home}/relite/current");
        $this->write("{$this->home}/relite-shared/htaccess-auth", "AuthType Basic\nRequire valid-user");

        // 偽の Release（file:// で引く）
        $this->releaseUrl = "file://{$this->root}/release";
        $this->publish(self::TAG);

        // 偽の PHP：artisan だけを偽にし、ほか（sha256 の計算など）は本物の PHP に渡す
        $this->write("{$this->root}/bin/php", str_replace('@REAL_PHP@', PHP_BINARY, <<<'SH'
            #!/usr/bin/env bash
            if [ "${1:-}" = artisan ]; then
                shift
                echo "${PWD} $*" >> "$FAKE_ARTISAN_LOG"
                case "$1" in
                    migrate) [ -z "${FAKE_MIGRATE_FAIL:-}" ] || exit 1 ;;
                    about) cat "$FAKE_ABOUT" ;;
                esac
                exit 0
            fi
            exec '@REAL_PHP@' "$@"
            SH));
        chmod("{$this->root}/bin/php", 0700);
        $this->makeServerPath();
        $this->setAbout('production', false);

        // 偽の公開の URL：状態のファイルに書いた番号を返す
        $this->write($this->statusFile, '401');
        $this->write("{$this->root}/router.php", "<?php http_response_code((int) file_get_contents('{$this->statusFile}')); echo 'x';\n");
        $port = $this->freePort();
        $this->server = new Process(['php', '-S', "127.0.0.1:{$port}", "{$this->root}/router.php"]);
        $this->server->start();
        $this->checkUrl = "http://127.0.0.1:{$port}/";
        $this->waitForServer();
    }

    protected function tearDown(): void
    {
        $this->server?->stop(0);

        parent::tearDown();
    }

    /**
     * 本番のサーバーにあると確かめたコマンドだけを入れたフォルダを作り、deploy.sh の PATH にする。
     * ここに無いコマンド（mktemp など）を deploy.sh が使うと、テストで見つからずに落ちる。
     */
    private function makeServerPath(): void
    {
        mkdir("{$this->root}/server-bin");
        $finder = new ExecutableFinder;
        foreach (self::SERVER_COMMANDS as $name) {
            $path = $finder->find($name);
            $this->assertNotNull($path, "テストの環境に {$name} がありません。");
            symlink($path, "{$this->root}/server-bin/{$name}");
        }
    }

    private function freePort(): int
    {
        $socket = stream_socket_server('tcp://127.0.0.1:0');
        $this->assertIsResource($socket);
        $name = (string) stream_socket_get_name($socket, false);
        fclose($socket);

        return (int) substr($name, (int) strrpos($name, ':') + 1);
    }

    private function waitForServer(): void
    {
        for ($i = 0; $i < 50; $i++) {
            if (@file_get_contents($this->checkUrl, false, stream_context_create(['http' => ['ignore_errors' => true]])) !== false) {
                return;
            }
            usleep(100_000);
        }
        $this->fail('偽の公開の URL が起きませんでした。');
    }

    private function makeRelease(string $name): void
    {
        $this->write("{$this->home}/relite/releases/{$name}/public/index.php", "<?php // {$name}\n");
    }

    private function publish(string $tag): void
    {
        $bundle = "{$this->root}/bundle-{$tag}";
        $this->makeBundleTree($bundle);
        $pack = $this->runCommand(['bash', $this->repoPath('deploy/release/pack.sh'), $bundle, $tag, "{$this->root}/release/{$tag}"]);
        $this->assertSame(0, $pack->getExitCode(), $pack->getErrorOutput());
    }

    private function setAbout(string $environment, bool $debug): void
    {
        $this->write($this->aboutFile, (string) json_encode(['environment' => [
            'application_name' => 'ReLite',
            'environment' => $environment,
            'debug_mode' => $debug,
        ]]));
    }

    /**
     * @param  array<string, string>  $env
     */
    private function deploy(string $argument, array $env = []): Process
    {
        return $this->runCommand(["{$this->root}/server-bin/bash", $this->repoPath('deploy/deploy.sh'), $argument], $env + [
            'PATH' => "{$this->root}/server-bin",
            'RELITE_BASE' => $this->home,
            'RELITE_RELEASE_URL' => $this->releaseUrl,
            'RELITE_PHP' => "{$this->root}/bin/php",
            'RELITE_CHECK_URLS' => $this->checkUrl,
            'FAKE_ARTISAN_LOG' => $this->artisanLog,
            'FAKE_ABOUT' => $this->aboutFile,
            'TMPDIR' => "{$this->root}/tmp",
        ]);
    }

    private function currentTarget(): string
    {
        return (string) readlink("{$this->home}/relite/current");
    }

    /**
     * @return list<string>
     */
    private function releaseNames(): array
    {
        $names = array_values(array_diff((array) scandir("{$this->home}/relite/releases"), ['.', '..']));
        sort($names);

        return array_map(strval(...), $names);
    }

    private function artisanCalls(): string
    {
        return file_exists($this->artisanLog) ? $this->read($this->artisanLog) : '';
    }

    private function assertNothingLeftBehind(): void
    {
        $this->assertSame([], array_values(array_diff((array) scandir("{$this->root}/tmp"), ['.', '..'])), '一時のファイルが残っている');
        $this->assertFileDoesNotExist("{$this->home}/relite/.deploy-tmp");
        $this->assertFileDoesNotExist("{$this->home}/relite/.deploy.lock");
    }

    // サーバーで動かない書き方（プロセス置換）を deploy.sh が使っていない

    public function test_deploy_script_uses_no_syntax_that_fails_on_the_server(): void
    {
        $this->assertNotSame([], self::SERVER_SYNTAX_WORKS);
        $script = $this->read($this->repoPath('deploy/deploy.sh'));

        foreach (self::SERVER_SYNTAX_FAILS as $label => $needle) {
            $lines = array_keys(array_filter(explode("\n", $script), fn (string $line) => str_contains($line, $needle)));
            $this->assertSame([], array_map(fn (int $i) => $i + 1, $lines), "deploy.sh が {$label} を使っている行");
        }
    }

    // 一覧の10：手順が自分の版を表示する

    public function test_version_prints_the_version_and_the_sha256_of_the_script(): void
    {
        $result = $this->deploy('version');

        $this->assertSame(0, $result->getExitCode(), $result->getErrorOutput());
        $hash = hash_file('sha256', $this->repoPath('deploy/deploy.sh'));
        $this->assertSame('deploy.sh 版 '.self::VERSION."（このファイルの sha256 {$hash}）\n", $result->getOutput());
    }

    // 一覧の6：合えば、展開し、shared に結び、Basic 認証を足し、migrate・optimize をして、current を切り替える

    public function test_deploy_places_the_release_and_switches_current(): void
    {
        $result = $this->deploy(self::TAG);

        $this->assertSame(0, $result->getExitCode(), $result->getErrorOutput());
        $this->assertStringStartsWith('deploy.sh 版 '.self::VERSION, $result->getOutput());
        $dest = "{$this->home}/relite/releases/".self::TAG;

        $this->assertSame('releases/'.self::TAG, $this->currentTarget());
        $this->assertSame('../../shared/storage', readlink("{$dest}/storage"));
        $this->assertSame('../../shared/.env', readlink("{$dest}/.env"));
        $this->assertSame("AuthType Basic\nRequire valid-user\nRewriteEngine On\n", $this->read("{$dest}/public/.htaccess"));

        $this->assertSame('701', $this->mode($dest));
        $this->assertSame('705', $this->mode("{$dest}/public"));
        $this->assertSame('705', $this->mode("{$dest}/public/build"));
        $this->assertSame('604', $this->mode("{$dest}/public/index.php"));
        $this->assertSame('604', $this->mode("{$dest}/public/.htaccess"));
        $this->assertSame('700', $this->mode("{$dest}/app"));
        $this->assertSame('600', $this->mode("{$dest}/app/Example.php"));

        $this->assertSame(
            "{$dest} migrate --force\n{$dest} optimize\n{$this->home}/relite/current about --only=environment --json\n",
            $this->artisanCalls(),
        );
        $this->assertStringContainsString('sha256 が合いました', $result->getOutput());
        $this->assertStringContainsString("{$this->checkUrl} はパスワード無しで 401", $result->getOutput());
        $this->assertStringContainsString('環境=production Debug=false', $result->getOutput());
        $this->assertSame(['7fe45fe', self::TAG], $this->releaseNames());
        $this->assertNothingLeftBehind();
    }

    // 前の deploy.sh が残した一時のフォルダ（.deploy-tmp）があれば、消して知らせ、置くのを進める

    public function test_deploy_removes_a_leftover_temporary_folder_and_goes_on(): void
    {
        $this->write("{$this->home}/relite/.deploy-tmp/relite-".self::TAG.'.tar.gz', 'stale');

        $result = $this->deploy(self::TAG);

        $this->assertSame(0, $result->getExitCode(), $result->getErrorOutput());
        $this->assertStringContainsString("前の deploy.sh が残した一時のフォルダ（{$this->home}/relite/.deploy-tmp）を消しました。", $result->getOutput());
        $this->assertStringContainsString('sha256 が合いました', $result->getOutput());
        $this->assertSame('releases/'.self::TAG, $this->currentTarget());
        $this->assertSame(['7fe45fe', self::TAG], $this->releaseNames());
        $this->assertNothingLeftBehind();
    }

    // 一覧の5：sha256 が合わなければ、何も変えずに止まる

    /**
     * @return array<string, array{\Closure(string): void, string}>
     */
    public static function brokenDownloads(): array
    {
        return [
            '固まりが壊れた' => [static function (string $dir): void {
                file_put_contents("{$dir}/relite-r20261203-1.tar.gz", 'broken', FILE_APPEND);
            }, '固まりの sha256 が合いません'],
            'sha256 の値が違う' => [static function (string $dir): void {
                file_put_contents("{$dir}/relite-r20261203-1.tar.gz.sha256", str_repeat('0', 64)."  relite-r20261203-1.tar.gz\n");
            }, '固まりの sha256 が合いません'],
            'sha256 が別のファイルを指す' => [static function (string $dir): void {
                $hash = hash_file('sha256', "{$dir}/relite-r20261203-1.tar.gz");
                file_put_contents("{$dir}/relite-r20261203-1.tar.gz.sha256", "{$hash}  relite-other.tar.gz\n");
            }, 'sha256 のファイルが別のファイルの名前（relite-other.tar.gz）を指しています'],
            'sha256 のファイルが無い' => [static function (string $dir): void {
                unlink("{$dir}/relite-r20261203-1.tar.gz.sha256");
            }, 'sha256 のファイルを取ってこられませんでした'],
        ];
    }

    /**
     * @param  \Closure(string): void  $break
     */
    #[DataProvider('brokenDownloads')]
    public function test_deploy_stops_without_changing_anything_when_the_download_does_not_match(\Closure $break, string $reason): void
    {
        $break("{$this->root}/release/".self::TAG);

        $result = $this->deploy(self::TAG);

        $this->assertSame(1, $result->getExitCode());
        $this->assertStringContainsString('止めました', $result->getErrorOutput());
        $this->assertStringContainsString($reason, $result->getErrorOutput());
        $this->assertSame('releases/7fe45fe', $this->currentTarget());
        $this->assertSame(['7fe45fe'], $this->releaseNames());
        $this->assertSame('', $this->artisanCalls());
        $this->assertNothingLeftBehind();
    }

    // 一覧の5：固まりの中に外を指す名前（../）があれば、展開せずに止まる

    public function test_deploy_stops_when_the_bundle_has_a_name_pointing_outside(): void
    {
        // 正しい中身に、版の外（releases/ の直下）を指す ./../escaped.txt を混ぜた固まりを、sha256 ごと作り直す
        $bundle = "{$this->root}/bundle-escape";
        $this->makeBundleTree($bundle);
        $this->write("{$this->root}/escaped.txt", "outside\n");
        $dir = "{$this->root}/release/".self::TAG;
        $tarball = "{$dir}/relite-".self::TAG.'.tar.gz';
        $tar = $this->runCommand(['tar', '-czPf', $tarball, '.', './../escaped.txt'], [], $bundle);
        $this->assertSame(0, $tar->getExitCode(), $tar->getErrorOutput());
        $this->assertStringContainsString('./../escaped.txt', $this->runCommand(['tar', '-tzf', $tarball])->getOutput());
        $this->write("{$tarball}.sha256", hash_file('sha256', $tarball).'  relite-'.self::TAG.".tar.gz\n");

        $result = $this->deploy(self::TAG);

        $this->assertSame(1, $result->getExitCode());
        $this->assertStringContainsString('固まりの中に、外を指す名前があります：./../escaped.txt', $result->getErrorOutput());
        $this->assertFileDoesNotExist("{$this->home}/relite/releases/escaped.txt");
        $this->assertFileDoesNotExist("{$this->home}/relite/escaped.txt");
        $this->assertSame('releases/7fe45fe', $this->currentTarget());
        $this->assertSame(['7fe45fe'], $this->releaseNames());
        $this->assertSame('', $this->artisanCalls());
        $this->assertNothingLeftBehind();
    }

    // 一覧の5：固まりの中の名前を1件も読めなければ、展開せずに止まる（読めないまま確かめを飛ばさない）

    public function test_deploy_stops_when_no_name_can_be_read_from_the_bundle(): void
    {
        // 中身の無い固まりを、sha256 ごと作り直す（tar -tzf は何も出さずに 0 で終わる）
        $dir = "{$this->root}/release/".self::TAG;
        $tarball = "{$dir}/relite-".self::TAG.'.tar.gz';
        $empty = "{$this->root}/empty-list";
        $this->write($empty, '');
        $tar = $this->runCommand(['tar', '-czf', $tarball, '-T', $empty]);
        $this->assertSame(0, $tar->getExitCode(), $tar->getErrorOutput());
        $this->assertSame('', $this->runCommand(['tar', '-tzf', $tarball])->getOutput());
        $this->write("{$tarball}.sha256", hash_file('sha256', $tarball).'  relite-'.self::TAG.".tar.gz\n");

        $result = $this->deploy(self::TAG);

        $this->assertSame(1, $result->getExitCode());
        $this->assertStringContainsString('固まりの中の名前を1件も読めませんでした', $result->getErrorOutput());
        $this->assertSame('releases/7fe45fe', $this->currentTarget());
        $this->assertSame(['7fe45fe'], $this->releaseNames());
        $this->assertSame('', $this->artisanCalls());
        $this->assertNothingLeftBehind();
    }

    // 一覧の7：ほかの deploy.sh が動いている（錠がある）ときは、何もせずに止まり、その錠を消さない

    public function test_deploy_stops_when_the_lock_is_already_taken_and_leaves_the_lock(): void
    {
        mkdir("{$this->home}/relite/.deploy.lock");
        $this->write("{$this->home}/relite/.deploy.lock/owner", 'other');

        $result = $this->deploy(self::TAG);

        $this->assertSame(1, $result->getExitCode());
        $this->assertStringContainsString('ほかの deploy.sh が動いています', $result->getErrorOutput());
        $this->assertSame('other', $this->read("{$this->home}/relite/.deploy.lock/owner"));
        $this->assertSame('releases/7fe45fe', $this->currentTarget());
        $this->assertSame(['7fe45fe'], $this->releaseNames());
        $this->assertSame('', $this->artisanCalls());
        $this->assertSame([], array_values(array_diff((array) scandir("{$this->root}/tmp"), ['.', '..'])), '一時のファイルが残っている');
    }

    // 一覧の7：切り替えの前に失敗したら current は変わらない。同じタグの版が既にあれば上書きしない

    public function test_a_failure_before_switching_removes_the_partial_release_and_keeps_current(): void
    {
        $result = $this->deploy(self::TAG, ['FAKE_MIGRATE_FAIL' => '1']);

        $this->assertNotSame(0, $result->getExitCode());
        $this->assertStringContainsString('current は変わっていません', $result->getErrorOutput());
        $this->assertSame('releases/7fe45fe', $this->currentTarget());
        $this->assertSame(['7fe45fe'], $this->releaseNames());
        $this->assertNothingLeftBehind();
    }

    public function test_an_existing_release_of_the_same_tag_is_not_overwritten(): void
    {
        $this->makeRelease(self::TAG);
        $this->write("{$this->home}/relite/releases/".self::TAG.'/marker', 'before');

        $result = $this->deploy(self::TAG);

        $this->assertSame(1, $result->getExitCode());
        $this->assertStringContainsString('既にあります。上書きしません', $result->getErrorOutput());
        $this->assertSame('before', $this->read("{$this->home}/relite/releases/".self::TAG.'/marker'));
        $this->assertSame('releases/7fe45fe', $this->currentTarget());
        $this->assertSame('', $this->artisanCalls());
        $this->assertNothingLeftBehind();
    }

    public function test_a_tag_of_the_wrong_form_is_refused(): void
    {
        $result = $this->deploy('../7fe45fe');

        $this->assertSame(1, $result->getExitCode());
        $this->assertStringContainsString('rYYYYMMDD-N ではありません', $result->getErrorOutput());
        $this->assertSame('releases/7fe45fe', $this->currentTarget());
    }

    // 一覧の8：切り替えた後に 401 と production・Debug OFF を確かめ、外れたら知らせて戻す手順を示す（自分では戻さない）

    /**
     * @return array<string, array{string, string, bool, string}>
     */
    public static function failedChecks(): array
    {
        return [
            'パスワード無しで 200（閉じていない）' => ['200', 'production', false, 'パスワード無しで 200 を返しました'],
            'Debug が ON' => ['401', 'production', true, 'production・Debug OFF ではありません'],
            '環境が production でない' => ['401', 'local', false, 'production・Debug OFF ではありません'],
        ];
    }

    #[DataProvider('failedChecks')]
    public function test_a_failed_check_after_switching_is_reported_with_the_rollback_command(string $status, string $environment, bool $debug, string $message): void
    {
        // 置いた後に版が4つになり、残す数（3）を超える並びにする（消す処理が動けば、一番古い 7fe45fe が消える）
        foreach (['r20261201-1', 'r20261202-1'] as $name) {
            $this->makeRelease($name);
        }
        $this->write($this->statusFile, $status);
        $this->setAbout($environment, $debug);

        $result = $this->deploy(self::TAG);

        $this->assertSame(1, $result->getExitCode());
        $this->assertStringContainsString($message, $result->getErrorOutput());
        $this->assertStringContainsString('deploy.sh rollback', $result->getErrorOutput());
        // 自分では戻さず、古い版も1つも消さない
        $this->assertSame('releases/'.self::TAG, $this->currentTarget());
        $this->assertStringContainsString('古い版は消していません', $result->getOutput());
        $this->assertStringNotContainsString('古い版を消しました', $result->getOutput());
        $this->assertSame(['7fe45fe', 'r20261201-1', 'r20261202-1', self::TAG], $this->releaseNames());
        $this->assertNothingLeftBehind();
    }

    // 一覧の9：版を3つ残し、それより古いものを消す。「戻す」で1つ前の版に切り替わる

    public function test_deploy_keeps_three_releases_including_the_new_one(): void
    {
        foreach (['r20261201-1', 'r20261202-1', 'r20261202-2'] as $name) {
            $this->makeRelease($name);
        }
        unlink("{$this->home}/relite/current");
        symlink('releases/r20261202-2', "{$this->home}/relite/current");

        $result = $this->deploy(self::TAG);

        $this->assertSame(0, $result->getExitCode(), $result->getErrorOutput());
        $this->assertSame(['r20261202-1', 'r20261202-2', self::TAG], $this->releaseNames());
        $this->assertStringContainsString('古い版を消しました：7fe45fe', $result->getOutput());
        $this->assertStringContainsString('古い版を消しました：r20261201-1', $result->getOutput());
    }

    public function test_deploy_after_rolling_back_to_the_oldest_keeps_the_release_that_was_current(): void
    {
        // 戻した後：版が3つあり、current は一番古い 7fe45fe を指す。置くと4つになり、消す数は1
        foreach (['r20261201-1', 'r20261202-1'] as $name) {
            $this->makeRelease($name);
        }

        $result = $this->deploy(self::TAG);

        $this->assertSame(0, $result->getExitCode(), $result->getErrorOutput());
        $this->assertSame('releases/'.self::TAG, $this->currentTarget());
        // 切り替えの直前に current だった 7fe45fe は消さない。守った分は残り、ほかも消さない
        $this->assertSame(['7fe45fe', 'r20261201-1', 'r20261202-1', self::TAG], $this->releaseNames());
        $this->assertStringNotContainsString('古い版を消しました', $result->getOutput());
        $this->assertNothingLeftBehind();
    }

    public function test_rollback_switches_to_the_previous_release_in_order(): void
    {
        // 番号は数として並べる（-10 は -2 より新しい）。形の違う名前（手で置いた版）は一番古い
        foreach (['r20261203-2', 'r20261203-10'] as $name) {
            $this->makeRelease($name);
        }
        unlink("{$this->home}/relite/current");
        symlink('releases/r20261203-10', "{$this->home}/relite/current");

        $first = $this->deploy('rollback');
        $this->assertSame(0, $first->getExitCode(), $first->getErrorOutput());
        $this->assertStringStartsWith('deploy.sh 版 '.self::VERSION, $first->getOutput());
        $this->assertSame('releases/r20261203-2', $this->currentTarget());
        $this->assertStringContainsString('マイグレーションは戻していません', $first->getOutput());
        $this->assertStringContainsString("{$this->checkUrl} はパスワード無しで 401", $first->getOutput());

        $second = $this->deploy('rollback');
        $this->assertSame(0, $second->getExitCode(), $second->getErrorOutput());
        $this->assertSame('releases/7fe45fe', $this->currentTarget());

        $third = $this->deploy('rollback');
        $this->assertSame(1, $third->getExitCode());
        $this->assertStringContainsString('より前の版がありません', $third->getErrorOutput());
        $this->assertSame('releases/7fe45fe', $this->currentTarget());

        // 戻しても版は消さない
        $this->assertSame(['7fe45fe', 'r20261203-10', 'r20261203-2'], $this->releaseNames());
        $this->assertNothingLeftBehind();
    }

    // 一覧の9：版の一覧の数え方。版が0件なら空の1行を1件と数えず、版が1つ（今の版だけ）なら前が無いと止まる

    public function test_rollback_with_no_release_says_there_is_none(): void
    {
        // current は残っているが、版のフォルダが1つも無い
        $this->removeTree("{$this->home}/relite/releases/7fe45fe");

        $result = $this->deploy('rollback');

        $this->assertSame(1, $result->getExitCode());
        $this->assertStringContainsString('に版が1つもありません', $result->getErrorOutput());
        $this->assertSame('releases/7fe45fe', $this->currentTarget());
        $this->assertNothingLeftBehind();
    }

    public function test_rollback_with_only_the_current_release_says_there_is_no_previous_one(): void
    {
        $result = $this->deploy('rollback');

        $this->assertSame(1, $result->getExitCode());
        $this->assertStringContainsString('今の版（7fe45fe）より前の版がありません', $result->getErrorOutput());
        $this->assertSame('releases/7fe45fe', $this->currentTarget());
        $this->assertSame(['7fe45fe'], $this->releaseNames());
        $this->assertNothingLeftBehind();
    }
}
