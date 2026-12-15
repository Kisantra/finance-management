<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Company;
use App\Models\PlatformAuditEvent;
use App\Services\PlatformAccessService;
use App\Support\CompanyModuleCatalog;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class CompanyFeatureController extends Controller
{
    public function index(Request $request): Response
    {
        $companySlug = $request->validate(['company' => ['sometimes', 'string', 'max:255']])['company'] ?? null;

        return Inertia::render('platform/features/index', [
            'featureCatalog' => fn () => CompanyModuleCatalog::presentation(),
            'platformCompanies' => fn () => Company::query()
                ->with('organization:id,name')
                ->orderBy('organization_id')
                ->orderBy('name')
                ->orderBy('id')
                ->get()
                ->map(fn (Company $company) => [
                    'slug' => $company->getTenantKey(),
                    'name' => $company->name,
                    'abbreviation' => $company->abbreviation,
                    'organizationName' => $company->organization?->name,
                    'status' => $company->status,
                    'enabledFeatures' => $company->enabledModuleKeys(),
                ]),
            'featureActivity' => fn () => PlatformAuditEvent::query()
                ->with('actor:id,name')
                ->where('subject_type', 'company')
                ->whereIn('action', ['company_feature.enabled', 'company_feature.disabled'])
                ->when($companySlug !== null, fn ($query) => $query->where('subject_id', $companySlug))
                ->latest('id')
                ->limit(10)
                ->get()
                ->map(fn (PlatformAuditEvent $event) => [
                    'companySlug' => $event->subject_id,
                    'featureKey' => $event->details['feature'],
                    'enabled' => $event->action === 'company_feature.enabled',
                    'actorName' => $event->actor?->name,
                    'changedAt' => $event->created_at->toIso8601String(),
                ]),
        ]);
    }

    public function update(Request $request, Company $targetCompany, string $feature): RedirectResponse
    {
        return app(PlatformAccessService::class)->withAccessLock(function () use ($request, $targetCompany, $feature) {
            abort_unless($request->user()->fresh()?->isPlatformAdmin(), 403);

            return $this->updateFeature($request, $targetCompany, $feature, 'platform');
        });
    }

    public function updateLegacy(Request $request, Company $targetCompany, string $feature): RedirectResponse
    {
        return app(PlatformAccessService::class)->withAccessLock(function () use ($request, $targetCompany, $feature) {
            $user = $request->user()->fresh();
            abort_unless($user?->isModuleOperator()
                && $user->organization_id !== null
                && $targetCompany->organization_id === $user->organization_id, 403);

            return $this->updateFeature($request, $targetCompany, $feature, 'legacy_operator');
        });
    }

    public function updateLegacyMining(Request $request, Company $targetCompany): RedirectResponse
    {
        return $this->updateLegacy($request, $targetCompany, 'mining');
    }

    private function updateFeature(Request $request, Company $company, string $feature, string $source): RedirectResponse
    {
        abort_unless(isset(CompanyModuleCatalog::definitions()[$feature]), 404);
        $request->validate(['enabled' => ['required', 'boolean']]);
        $company->setModule($feature, $request->boolean('enabled'), $request->user()->getKey(), $source, onlyActive: true);

        return back()->with('success', __('Status fitur perusahaan diperbarui.'));
    }
}
