<?php

namespace App\Http\Controllers;

use App\Models\BankTransaction;
use App\Models\BankTransactionSplit;
use App\Models\User;
use App\Services\TransactionSplits;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class TransactionSplitController extends Controller
{
    public function destroy(Request $request, BankTransaction $bankTransaction, int $split)
    {
        return $this->change($request, $bankTransaction, $split);
    }

    public function change(Request $request, BankTransaction $bankTransaction, ?int $split = null)
    {
        $this->authorizeParent($request, $bankTransaction, true);
        $deleting = $request->isMethod('delete');
        $item = $deleting ? [] : $request->validate(TransactionSplits::rules());
        DB::transaction(function () use ($request, $bankTransaction, $split, $deleting, $item) {
            $parent = BankTransaction::lockForUpdate()->findOrFail($bankTransaction->id);
            $this->authorizeParent($request, $parent, true);
            $part = $split === null ? null : $parent->splits()->findOrFail($split);
            if ($deleting) {
                $part->record('delete');
                BankTransactionSplit::discard($part->attachment_path);
                $part->delete();
            } else {
                TransactionSplits::saveParts($parent, [$item], $part);
            }
        });

        return response()->noContent();
    }

    private function authorizeParent(Request $request, BankTransaction $parent, bool $edit = false): void
    {
        abort_unless($request->user()->can($parent->abilityFor('view'))
            && (! $edit || $request->user()->can($parent->abilityFor('edit'))), 403);
        TransactionSplits::checkParent($parent, 0);
    }

    public function attachment(Request $request, BankTransaction $bankTransaction, int $split)
    {
        $this->authorizeParent($request, $bankTransaction);
        $part = $bankTransaction->splits()->findOrFail($split);
        abort_unless($part->attachment_path, 404);

        return Storage::disk('local')->download($part->attachment_path, $part->attachment_name);
    }

    public function history(Request $request, BankTransaction $bankTransaction)
    {
        $this->authorizeParent($request, $bankTransaction);
        $events = DB::table('transaction_split_events')->where('bank_transaction_id', $bankTransaction->id)->latest('id')->paginate(20);
        $names = User::whereIn('id', $events->pluck('user_id'))->pluck('name', 'id');

        return response()->json(['events' => $events->getCollection()->map(fn ($event) => [
            'user' => $names[$event->user_id] ?? null, 'date' => $event->created_at, 'action' => $event->action,
            'part' => json_decode($event->snapshot, true),
        ]), 'more' => $events->hasMorePages()]);
    }
}
