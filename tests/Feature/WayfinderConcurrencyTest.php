<?php

namespace Tests\Feature;

use Illuminate\Filesystem\Filesystem;
use PHPUnit\Framework\TestCase;
use Symfony\Component\Process\Process;

class WayfinderConcurrencyTest extends TestCase
{
    public function test_concurrent_generators_produce_the_same_files_as_a_single_run(): void
    {
        $root = dirname(__DIR__, 2);
        $temp = sys_get_temp_dir().'/wayfinder-'.bin2hex(random_bytes(12));
        $files = new Filesystem;
        $files->makeDirectory($temp.'/views', 0755, true);
        $generate = fn () => new Process(
            [PHP_BINARY, 'artisan', 'wayfinder:generate', '--path='.$temp.'/js'],
            $root,
            ['VIEW_COMPILED_PATH' => $temp.'/views'],
        );
        $snapshot = fn () => collect($files->allFiles($temp.'/js'))
            ->mapWithKeys(fn ($file) => [$file->getRelativePathname() => hash_file('sha256', $file->getPathname())])
            ->sortKeys()->all();

        // Mulai dengan cache Blade dan direktori keluaran kosong seperti pada checkout baru.
        $jobs = [$generate(), $generate(), $generate()];
        try {
            foreach ($jobs as $job) {
                $job->start();
            }
            foreach ($jobs as $job) {
                $this->assertSame(0, $job->wait(), $job->getOutput().$job->getErrorOutput());
            }

            $parallel = $snapshot();
            $this->assertNotEmpty($parallel);
            $generate()->mustRun();
            $this->assertSame($snapshot(), $parallel);
        } finally {
            foreach ($jobs as $job) {
                $job->stop();
            }
            $files->deleteDirectory($temp);
        }
    }
}
