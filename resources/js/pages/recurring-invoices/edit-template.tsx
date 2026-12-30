import { Head, Link, usePage } from '@inertiajs/react';
import { ArrowLeft } from 'lucide-react';
import * as React from 'react';
import { TemplateForm } from './create-template';
import { t } from '@/i18n';
import { PageHeader } from '@/components/shared/page-header';
import { AppLayout } from '@/layouts/app-layout';
import { companyUrl } from '@/lib/company';
import type { SharedProps } from '@/types';

/* ─────────────────────────────────── types ─── */

interface TemplateItem {
    client_id: number | null;
    service_name: string;
    quantity: number;
    unit: string;
    unit_price: number;
    cogs_amount: number;
    is_tax_deposit: boolean;
}

interface ClientOption { id: number; name: string; display_name: string; email: string }
interface ServiceOption { id: number; name: string; price: number; type: string }

interface Props extends SharedProps {
    template: {
        id: number;
        template_name: string;
        client_id: number;
        start_date: string;
        end_date: string;
        frequency: string;
        invoice_template: {
            items: TemplateItem[];
            discount_type: 'fixed' | 'percentage';
            discount_value: number;
            discount_reason: string;
        };
    };
    clients: ClientOption[];
    services: ServiceOption[];
}

/* ─────────────────────────────────── page ─── */

function EditTemplatePage() {
    const { template, clients, services } = usePage<Props>().props;

    const initialData = {
        template_name: template.template_name,
        client_id: template.client_id,
        start_date: template.start_date,
        end_date: template.end_date,
        frequency: template.frequency,
        items: template.invoice_template?.items ?? [],
        discount_type: template.invoice_template?.discount_type ?? 'fixed' as 'fixed' | 'percentage',
        discount_value: template.invoice_template?.discount_value ?? 0,
        discount_reason: template.invoice_template?.discount_reason ?? '',
    };

    return (
        <>
            <Head title={t('Ubah Template — {{name}}', { name: template.template_name })} />
            <div className="space-y-4">
                <div className="flex items-start gap-3">
                    <Link
                        aria-label={t('Kembali ke template')}
                        href={companyUrl('/recurring-invoices?tab=templates')}
                        className="mt-0.5 h-9 w-9 shrink-0 rounded-full flex items-center justify-center border border-ob-line hover:bg-ob-hover transition-colors"
                    >
                        <ArrowLeft className="w-4 h-4 text-ob-ink-2" />
                    </Link>
                    <PageHeader className="min-w-0 flex-1" title={t('Ubah Template')} description={template.template_name} />
                </div>

                <TemplateForm
                    clients={clients}
                    services={services}
                    submitUrl={companyUrl(`/recurring-invoices/templates/${template.id}`)}
                    method="put"
                    submitLabel={t('Perbarui Template')}
                    isEdit={true}
                    initialData={initialData}
                />
            </div>
        </>
    );
}

EditTemplatePage.layout = (page: React.ReactNode) => <AppLayout>{page}</AppLayout>;

export default EditTemplatePage;
