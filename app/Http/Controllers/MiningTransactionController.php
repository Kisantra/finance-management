<?php

namespace App\Http\Controllers;

use App\Models\BankTransaction;
use App\Models\MiningReport;
use App\Services\Ai\AiGateway;
use App\Services\Ai\AiTidakTersedia;
use App\Services\Mining\MiningSources;
use App\Services\Mining\MiningTransactionAdvisor;
use App\Services\Mining\MiningWorkflow;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class MiningTransactionController extends Controller
{
    private const PERIOD = [
        'year' => 'required|integer|between:2000,2100',
        'quarter' => 'required|integer|between:1,4',
    ];

    private const DRAFT = self::PERIOD + ['token' => 'required|string|max:64'];

    public function index(Request $request, MiningWorkflow $workflow, MiningSources $sources): JsonResponse
    {
        $data = $request->validate(self::DRAFT + [
            'page' => 'sometimes|integer|min:1',
            'per_page' => 'sometimes|integer|between:1,100',
            'search' => 'nullable|string|max:200',
            'category_id' => ['nullable', Rule::when($request->input('category_id') === 'none', 'in:none', ['integer', 'min:1'])],
            'direction' => 'nullable|in:credit,debit',
            'mapping_status' => 'nullable|in:mapped,unmapped,excluded,stale',
        ]);
        $draft = $this->currentDraft($data, $workflow);
        $overrides = $draft->transaction_mapping ?? [];
        $snapshot = $draft->transaction_snapshot ?? [];
        $categoryMapping = $draft->mapping;
        $sheets = $draft->matrix['sheets'];
        $query = $sources->transactions($draft->year, $draft->quarter);
        $missing = $overrides === [] ? [] : array_values(array_diff(
            array_keys($overrides),
            (clone $query)->whereIntegerInRaw('id', array_keys($overrides))->pluck('id')->all(),
        ));

        if (isset($data['search'])) {
            $like = '%'.strtr($data['search'], ['!' => '!!', '%' => '!%', '_' => '!_']).'%';
            $query->where(fn (Builder $search) => $search
                ->whereRaw("description LIKE ? ESCAPE '!'", [$like])
                ->orWhereHas('category', fn (Builder $category) => $category->whereRaw("label LIKE ? ESCAPE '!'", [$like])));
        }
        if (isset($data['category_id'])) {
            if ($data['category_id'] === 'none') {
                $query->whereNull('category_id');
            } else {
                $query->where('category_id', (int) $data['category_id']);
            }
        }
        if (isset($data['direction'])) {
            $query->where('transaction_type', $data['direction']);
        }
        $status = $data['mapping_status'] ?? null;
        $this->filterMappingStatus($query, $overrides, array_keys($categoryMapping), $status);
        if (in_array($status, ['stale', 'mapped', 'excluded'], true)) {
            $staleIds = $this->staleIds(clone $query, $overrides, $categoryMapping, $snapshot, $sources);
            if ($status === 'stale') {
                $query->whereIntegerInRaw('id', $staleIds);
            } else {
                $query->whereIntegerNotInRaw('id', $staleIds);
            }
        }

        $page = $query->with(['bankAccount:id,account_name', MiningSources::TRANSACTION_CATEGORY])
            ->orderByDesc('transaction_date')->orderByDesc('id')
            ->paginate($data['per_page'] ?? 25, MiningSources::TRANSACTION_FIELDS, page: $data['page'] ?? 1);

        $allowedTargets = [];
        $rows = $page->getCollection()->map(function (BankTransaction $row) use ($sources, $overrides, $snapshot, $categoryMapping, $sheets, &$allowedTargets) {
            $categoryTarget = $row->category_id === null ? null : ($categoryMapping[$row->category_id] ?? null);
            $type = $row->category?->type;
            $direction = $row->transaction_type;
            $allowed = $allowedTargets["{$direction}|{$categoryTarget}|{$type}"] ??= array_column(
                $sources->transactionTargets($sheets, $direction, $categoryTarget, $type), 'id',
            );
            $fingerprint = $sources->transactionFingerprint($row);
            $target = $overrides[$row->id] ?? null;

            return [
                'id' => $row->id,
                'date' => $row->transaction_date->toDateString(),
                'direction' => $direction,
                'amount' => $row->amount,
                'description' => (string) $row->description,
                'category_id' => $row->category_id,
                'category_name' => $row->category?->label,
                'account_name' => $row->bankAccount?->account_name,
                'has_attachment' => $row->hasAttachment(),
                'attachment_url' => $row->attachment_url,
                'attachment_name' => $row->attachment_name,
                'target' => $target,
                'category_target' => $categoryTarget,
                'allowed_targets' => $allowed,
                'fingerprint' => $fingerprint,
                'stale' => $target !== null && $sources->isTransactionStale($row, $target, $categoryMapping, $snapshot, $fingerprint),
            ];
        });

        return $this->privateJson([
            'data' => $rows->values()->all(),
            'current_page' => $page->currentPage(),
            'last_page' => $page->lastPage(),
            'per_page' => $page->perPage(),
            'total' => $page->total(),
            'from' => $page->firstItem(),
            'to' => $page->lastItem(),
            'missing_overrides' => $missing,
        ]);
    }

    public function suggestions(Request $request, MiningWorkflow $workflow, MiningSources $sources, MiningTransactionAdvisor $advisor, AiGateway $ai): JsonResponse
    {
        $data = $request->validate(self::DRAFT + [
            'transaction_ids' => 'required|array|list|min:1|max:'.MiningTransactionAdvisor::BATCH_SIZE,
            'transaction_ids.*' => 'required|integer|min:1|distinct',
        ]);
        $draft = $this->currentDraft($data, $workflow);
        $ids = array_map('intval', $data['transaction_ids']);
        $eligibleIds = array_diff($ids, array_keys($draft->transaction_mapping ?? []));

        try {
            $ai->periksa($request->user());
            $rows = $sources->transactions($draft->year, $draft->quarter)
                ->whereIn('id', $eligibleIds)
                ->with(MiningSources::TRANSACTION_CATEGORY)
                ->orderBy('id')
                ->get(MiningSources::TRANSACTION_FIELDS);
            $suggestions = $advisor->suggest($rows, $draft->matrix['sheets']);
        } catch (AiTidakTersedia $e) {
            return $this->privateJson(['message' => $e->getMessage()], 422);
        }

        return $this->privateJson([
            'suggestions' => $suggestions,
            'skipped' => array_values(array_diff($ids, array_column($suggestions, 'id'))),
        ]);
    }

    public function contributors(Request $request, MiningWorkflow $workflow, MiningSources $sources): JsonResponse
    {
        $data = $request->validate(self::PERIOD + [
            'revision' => 'sometimes|integer|min:1',
            'token' => 'sometimes|required|string|max:64',
            'cell' => 'required|string|regex:/^[bcef][A-Z]\d{1,2}$/D',
            'page' => 'sometimes|integer|between:1,1000000',
            'per_page' => 'sometimes|integer|between:1,100',
        ]);
        $year = (int) $data['year'];
        $quarter = (int) $data['quarter'];
        $query = MiningReport::forPeriod($year, $quarter);
        $report = isset($data['revision'])
            ? $query->where('revision', (int) $data['revision'])->firstOrFail()
            : ($query->first() ?? $workflow->draft($year, $quarter));
        if (isset($data['token']) && ! hash_equals($report->token, $data['token'])) {
            throw ValidationException::withMessages(['report' => __('Laporan telah berubah. Muat ulang sebelum menyimpan kembali.')]);
        }

        $snapshot = $report->transaction_snapshot;
        abort_if($snapshot === null, 404);
        $cell = $data['cell'];
        $contributors = $sources->transactionContributors($snapshot, $cell);
        abort_if($contributors === [], 404);

        $page = (int) ($data['page'] ?? 1);
        $perPage = (int) ($data['per_page'] ?? 25);
        $result = new LengthAwarePaginator(array_slice($contributors, ($page - 1) * $perPage, $perPage), count($contributors), $perPage, $page);

        return $this->privateJson([
            'data' => $result->items(),
            'current_page' => $result->currentPage(),
            'last_page' => $result->lastPage(),
            'per_page' => $result->perPage(),
            'total' => $result->total(),
            'from' => $result->firstItem(),
            'to' => $result->lastItem(),
            'revision' => $report->revision,
            'manual_override' => isset($report->manual[$cell]),
            'automatic_amount' => $report->automatic[$cell] ?? null,
        ]);
    }

    private function currentDraft(array $data, MiningWorkflow $workflow): MiningReport
    {
        $year = (int) $data['year'];
        $quarter = (int) $data['quarter'];
        $draft = MiningReport::forPeriod($year, $quarter)->first() ?? $workflow->draft($year, $quarter);
        if ($draft->status !== 'draft' || ! hash_equals($draft->token, $data['token'])) {
            throw ValidationException::withMessages(['report' => __('Laporan telah berubah. Muat ulang sebelum menyimpan kembali.')]);
        }

        return $draft;
    }

    private function filterMappingStatus(Builder $query, array $overrides, array $categoryIds, ?string $status): void
    {
        $excluded = array_keys(array_filter($overrides, fn (string $target) => $target === MiningSources::EXCLUDE_TRANSACTION));

        if ($status === 'excluded') {
            $query->whereIntegerInRaw('id', $excluded);
        } elseif ($status === 'mapped') {
            $query->whereIntegerNotInRaw('id', $excluded)
                ->where(fn (Builder $mapped) => $mapped
                    ->whereIntegerInRaw('id', array_keys($overrides))
                    ->orWhereIntegerInRaw('category_id', $categoryIds));
        } elseif ($status === 'unmapped') {
            $query->whereIntegerNotInRaw('id', array_keys($overrides))
                ->where(fn (Builder $unmapped) => $unmapped
                    ->whereNull('category_id')->orWhereIntegerNotInRaw('category_id', $categoryIds));
        }
    }

    private function staleIds(Builder $query, array $overrides, array $mapping, array $snapshot, MiningSources $sources): array
    {
        if ($overrides === []) {
            return [];
        }

        $ids = [];
        $rows = $query->whereIntegerInRaw('id', array_keys($overrides))
            ->with(MiningSources::TRANSACTION_CATEGORY)->select(MiningSources::TRANSACTION_FIELDS)->lazyById(250);
        foreach ($rows as $row) {
            if ($sources->isTransactionStale($row, $overrides[$row->id], $mapping, $snapshot)) {
                $ids[] = $row->id;
            }
        }

        return $ids;
    }

    private function privateJson(array $data, int $status = 200): JsonResponse
    {
        return response()->json($data, $status)->header('Cache-Control', 'private, no-store');
    }
}
