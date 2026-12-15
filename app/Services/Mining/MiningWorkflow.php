<?php

namespace App\Services\Mining;

use App\Models\MiningReport;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class MiningWorkflow
{
    public function __construct(private MiningMatrix $engine, private MiningSources $sources) {}

    public function draft(int $year, int $quarter): MiningReport
    {
        // Sambung isian tahun berjalan dari triwulan final terdekat. Tahun baru
        // hanya membawa pemetaan, tidak menyalin nominal periode sebelumnya.
        $previous = MiningReport::where('year', $year)->where('quarter', '<', $quarter)
            ->where('status', 'final')->orderByDesc('quarter')->orderByDesc('revision')->first();
        $mapping = $previous?->mapping ?? MiningReport::where('year', '<', $year)
            ->where('status', 'final')->orderByDesc('year')->orderByDesc('quarter')->orderByDesc('revision')->value('mapping') ?? [];
        $mapping = array_intersect_key($mapping, array_flip(array_column($this->sources->categories(), 'id')));
        $decisions = $previous?->transaction_mapping ?? [];
        $previousSnapshot = $previous?->transaction_snapshot;
        ['automatic' => $automatic, 'snapshot' => $snapshot] = $this->sources->collect(
            $year, $quarter, $mapping, $decisions, $previousSnapshot['fingerprints'] ?? [],
            $previousSnapshot['entries'] ?? [], $previous?->quarter ?? 0,
        );
        $manual = $previous?->manual ?? [];
        if ($previous) {
            // Gunakan nilai yang sudah ditutup sampai pengguna memilih sinkronisasi.
            $automatic = array_replace(array_diff_key($automatic, $previous->matrix['inputs']), $previous->automatic);
            $snapshot['from'] = $previousSnapshot['from'] ?? $snapshot['from'];
        }
        $matrix = $this->engine->build($year, $quarter, $automatic, $manual);
        $token = hash('sha256', json_encode([tenant('id'), $year, $quarter, $manual, $mapping, $automatic, $decisions, $previous?->token], JSON_THROW_ON_ERROR));

        return new MiningReport([
            'year' => $year, 'quarter' => $quarter, 'revision' => 0, 'status' => 'draft',
            'token' => $token, 'manual' => $manual, 'mapping' => $mapping, 'automatic' => $automatic, 'matrix' => $matrix,
            'transaction_mapping' => $decisions, 'transaction_snapshot' => $snapshot,
        ]);
    }

    public function apply(array $request, int $userId): MiningReport
    {
        try {
            return DB::transaction(fn () => $this->transition($request, $userId), 3);
        } catch (UniqueConstraintViolationException) {
            $this->stale();
        }
    }

    private function transition(array $data, int $userId): MiningReport
    {
        $year = (int) $data['year'];
        $quarter = (int) $data['quarter'];
        $action = $data['action'];
        $report = MiningReport::forPeriod($year, $quarter)->lockForUpdate()->first() ?? $this->draft($year, $quarter);
        if (! hash_equals($report->token, $data['token'])) {
            $this->stale();
        }

        $allowed = match ($report->status) {
            'draft' => ['save', 'refresh', 'review'],
            'review' => ['reopen', 'finalize'],
            'final' => ['revise'],
        };
        if (! in_array($action, $allowed, true)) {
            throw ValidationException::withMessages(['report' => __('Tindakan tidak tersedia untuk status laporan ini.')]);
        }

        $changes = [];
        if ($action === 'revise') {
            $report = $report->replicate();
            $report->revision++;
        } elseif ($report->status === 'draft') {
            if ($action === 'save' || $action === 'review') {
                $mapping = $data['mapping'];
                $this->sources->validateMapping($mapping, $report->matrix['sheets']);
                $report->manual = $this->manual($data['manual'], $report->matrix['inputs']);
                $patched = $this->sources->patchTransactions($report, $mapping, $data['transaction_mapping'] ?? [], $data['transaction_evidence'] ?? []);
                $changes = $patched['changes'];
                if ($mapping != $report->mapping || $changes !== []) {
                    $report->mapping = $mapping;
                    $report->transaction_mapping = $patched['mapping'];
                    $this->refreshSources($report, $patched['fingerprints']);
                }
            }
            if ($action === 'refresh') {
                $report->mapping = array_intersect_key($report->mapping, array_flip(array_column($this->sources->categories(), 'id')));
                $this->refreshSources($report, $report->transaction_snapshot['fingerprints'] ?? []);
            }
            $report->matrix = $this->engine->build($year, $quarter, $report->automatic, $report->manual);
        }

        if ($action === 'review' || $action === 'finalize') {
            $this->sources->validateTransactionEvidence($report);
        }
        if ($action === 'finalize' && $report->matrix['issues'] !== []) {
            throw ValidationException::withMessages(['report' => __('Selesaikan semua selisih dan isian wajib sebelum finalisasi.')]);
        }
        $report->status = match ($action) {
            'review' => 'review',
            'finalize' => 'final',
            default => 'draft',
        };
        $report->revision = max(1, $report->revision);
        $report->token = (string) Str::uuid();
        $report->updated_by = $userId;
        $report->save();

        if ($changes !== []) {
            DB::table('mining_transaction_mapping_changes')->insert([
                'mining_report_id' => $report->getKey(),
                'user_id' => $userId,
                'changes' => json_encode($changes, JSON_THROW_ON_ERROR),
                'created_at' => now(),
            ]);
        }

        return $report;
    }

    private function refreshSources(MiningReport $report, array $fingerprints): void
    {
        $sources = $this->sources->collect(
            $report->year, $report->quarter, $report->mapping, $report->transaction_mapping ?? [],
            $fingerprints, $report->transaction_snapshot['entries'] ?? [],
        );
        $report->automatic = $sources['automatic'];
        $report->transaction_snapshot = $sources['snapshot'];
    }

    private function manual(array $cells, array $inputs): array
    {
        $clean = [];
        foreach ($cells as $key => $value) {
            $kind = $inputs[$key] ?? null;
            $valid = match ($kind) {
                'text' => is_string($value) && mb_strlen($value) <= 1000 && ! preg_match('/[\x00-\x08\x0B\x0C\x0E-\x1F]/', $value),
                'volume' => is_numeric($value) && preg_match('/^\d{1,12}(\.\d{1,3})?$/D', (string) $value),
                'money' => is_numeric($value) && preg_match('/^-?\d{1,15}$/D', (string) $value)
                    && (! preg_match('/^b[A-Z]9$/', $key) || $value >= 0),
                default => false,
            };
            if (! $valid) {
                throw ValidationException::withMessages(['report' => __('Sel tidak dapat diubah atau nilai di luar batas.')]);
            }
            $clean[$key] = match ($kind) {
                'volume' => (float) $value,
                'money' => (int) $value,
                default => $value,
            };
        }

        return $clean;
    }

    private function stale(): never
    {
        throw ValidationException::withMessages(['report' => __('Laporan telah berubah. Muat ulang sebelum menyimpan kembali.')]);
    }
}
