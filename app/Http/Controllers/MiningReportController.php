<?php

namespace App\Http\Controllers;

use App\Exports\MiningReportExport;
use App\Models\MiningReport;
use App\Services\Mining\MiningSources;
use App\Services\Mining\MiningWorkflow;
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
        abort_unless(tenant()->hasModule('mining'), 404);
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
        $matrix = $this->localizedMatrix($report->matrix);

        return Inertia::render('reports/mining/index', [
            ...$report->only(['year', 'quarter', 'revision', 'status', 'token']),
            'matrix' => $matrix,
            'manual' => (object) $report->manual,
            'automatic' => (object) $report->automatic,
            'mapping' => (object) $report->mapping,
            'categories' => $sources->categories(),
            'targets' => $sources->targets($matrix['sheets']),
            'history' => $history,
            'canEdit' => $request->user()->can('edit mining reports'),
            'canFinalize' => $request->user()->can('finalize mining reports'),
        ]);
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

    public function update(Request $request, MiningWorkflow $workflow): RedirectResponse
    {
        abort_unless(tenant()->hasModule('mining'), 404);
        abort_unless($request->user()->can($request->input('action') === 'finalize' ? 'finalize mining reports' : 'edit mining reports'), 403);
        $data = $request->validate(self::PERIOD + [
            'action' => 'required|string|in:save,refresh,review,reopen,finalize,revise',
            'token' => 'required|string|max:64',
            'mapping' => 'present_if:action,save,review|array|max:2000',
            'manual' => 'present_if:action,save,review|array|max:1000',
        ]);
        $report = $workflow->apply($data, $request->user()->getKey());

        return to_route('reports.mining.index', ['year' => $report->year, 'quarter' => $report->quarter])
            ->with('success', __('Laporan pertambangan diperbarui.'));
    }

    public function export(Request $request, MiningReportExport $export): StreamedResponse
    {
        abort_unless(tenant()->hasModule('mining'), 404);
        $request->validate(self::PERIOD + ['revision' => 'required|integer|min:1']);
        $report = MiningReport::forPeriod($request->integer('year'), $request->integer('quarter'))
            ->where('revision', $request->integer('revision'))->firstOrFail();

        return $export->download($report->matrix, $report->year, $report->quarter, $report->revision);
    }
}
