<?php

namespace App\Http\Controllers;

use App\Exports\MiningReportExport;
use App\Models\MiningReport;
use App\Services\Ai\AiGateway;
use App\Services\Ai\AiTidakTersedia;
use App\Services\Mining\MiningSources;
use App\Services\Mining\MiningSuggestions;
use App\Services\Mining\MiningWorkflow;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class MiningReportController extends Controller
{
    private const PERIOD = [
        'year' => 'required|integer|between:2000,2100',
        'quarter' => 'required|integer|between:1,4',
    ];

    public function index(Request $request, MiningWorkflow $workflow, MiningSources $sources): Response
    {
        $request->mergeIfMissing(['year' => now()->year, 'quarter' => now()->quarter]);
        $request->validate(self::PERIOD + ['revision' => 'sometimes|integer|min:1']);
        $year = $request->integer('year');
        $quarter = $request->integer('quarter');
        $query = MiningReport::forPeriod($year, $quarter);
        $history = (clone $query)->get(['revision', 'status', 'updated_at'])->map(fn ($row) => [
            'revision' => $row->revision, 'status' => $row->status, 'updatedAt' => $row->updated_at->toIso8601String(),
        ]);
        $report = $request->has('revision')
            ? $query->where('revision', $request->integer('revision'))->firstOrFail()
            : ($query->first() ?? $workflow->draft($year, $quarter));

        Inertia::encryptHistory();
        $matrix = $this->matrixWithSources($report, $sources);
        $canViewBank = $request->user()->can('view bank-accounts');
        $snapshot = $canViewBank ? $report->transaction_snapshot : null;
        $transactionMapping = $report->transaction_mapping ?? [];
        if ($snapshot !== null) {
            $matrix['transactionSources'] = (object) $sources->transactionCellCounts($snapshot);
        }
        if ($report->manual !== []) {
            $matrix['originalSources'] = array_intersect_key(
                $sources->cellSources($matrix, $report->automatic, $report->mapping, [], $transactionMapping),
                $report->manual,
            );
        }
        $matrix = $this->localizedMatrix($matrix);

        return Inertia::render('reports/mining/index', [
            ...$report->only(['year', 'quarter', 'revision', 'status', 'token']),
            'matrix' => $matrix,
            'manual' => (object) $report->manual,
            'automatic' => (object) $report->automatic,
            'mapping' => (object) $report->mapping,
            'transactionMapping' => (object) ($canViewBank ? $transactionMapping : []),
            'transactionCoverage' => $snapshot !== null ? $sources->transactionCoverage($snapshot) : null,
            'categories' => $sources->categories(),
            'targets' => $sources->targets($matrix['sheets']),
            'history' => $history,
            'canEdit' => $request->user()->can('edit mining reports'),
            'canViewBank' => $canViewBank,
            'canFinalize' => $request->user()->can('finalize mining reports'),
        ]);
    }

    private function matrixWithSources(MiningReport $report, MiningSources $sources): array
    {
        $matrix = $report->matrix;
        $matrix['sources'] = $sources->cellSources(
            $matrix, $report->automatic, $report->mapping, $report->manual, $report->transaction_mapping ?? [],
        );

        return $matrix;
    }

    // Terjemahkan hanya salinan tampilan. Angka, teks pengguna dan snapshot
    // asli tidak pernah diterjemahkan atau diubah saat berganti bahasa.
    private function localizedMatrix(array $matrix): array
    {
        foreach ($matrix['sheets'] as &$sheet) {
            $sheet['title'] = __($sheet['title']);
            foreach (['columns', 'rows'] as $section) {
                foreach ($sheet[$section] as &$entry) {
                    $entry['label'] = __($entry['label']);
                    if (! empty($entry['unit'])) {
                        $entry['unit'] = __($entry['unit']);
                    }
                }
                unset($entry);
            }
        }
        unset($sheet);
        $matrix['issues'] = array_map(fn ($issue) => __($issue), $matrix['issues']);

        return $matrix;
    }

    public function suggestions(Request $request, MiningWorkflow $workflow, MiningSuggestions $suggestions, AiGateway $ai): JsonResponse
    {
        $request->validate(self::PERIOD + ['token' => 'required|string|max:64']);
        $year = $request->integer('year');
        $quarter = $request->integer('quarter');

        try {
            $ai->periksa($request->user());
            $draft = MiningReport::forPeriod($year, $quarter)->first() ?? $workflow->draft($year, $quarter);
            if ($draft->status !== 'draft' || ! hash_equals($draft->token, $request->input('token'))) {
                return response()->json(['message' => __('Laporan telah berubah. Muat ulang sebelum menyimpan kembali.')], 422);
            }

            return response()->json($suggestions->forDraft($draft))->header('Cache-Control', 'private, no-store');
        } catch (AiTidakTersedia $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }
    }

    public function update(Request $request, MiningWorkflow $workflow): RedirectResponse
    {
        abort_unless($request->user()->can($request->input('action') === 'finalize' ? 'finalize mining reports' : 'edit mining reports'), 403);
        if ($request->input('transaction_mapping') || $request->input('transaction_evidence')) {
            abort_unless($request->user()->can('view bank-accounts'), 403);
        }
        $data = $request->validate(self::PERIOD + [
            'action' => 'required|string|in:save,refresh,review,reopen,finalize,revise',
            'token' => 'required|string|max:64',
            'mapping' => 'present_if:action,save,review|array|max:2000',
            'manual' => 'present_if:action,save,review|array|max:1000',
            'transaction_mapping' => 'sometimes|prohibited_unless:action,save,review|array|max:5000',
            'transaction_evidence' => 'sometimes|prohibited_unless:action,save,review|array|max:5000',
        ]);
        $report = $workflow->apply($data, $request->user()->getKey());

        return to_route('reports.mining.index', ['year' => $report->year, 'quarter' => $report->quarter])
            ->with('success', __('Laporan pertambangan diperbarui.'));
    }

    public function export(Request $request, MiningReportExport $export, MiningSources $sources): StreamedResponse
    {
        $request->validate(self::PERIOD + ['revision' => 'required|integer|min:1']);
        $report = MiningReport::forPeriod($request->integer('year'), $request->integer('quarter'))
            ->where('revision', $request->integer('revision'))->firstOrFail();

        return $export->download($this->matrixWithSources($report, $sources), $report->year, $report->quarter, $report->revision);
    }
}
