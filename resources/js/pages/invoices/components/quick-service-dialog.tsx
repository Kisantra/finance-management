import { Check } from 'lucide-react';
import * as React from 'react';
import { toast } from 'sonner';
import { CurrencyInput } from '@/components/shared/currency-input';
import { Button } from '@/components/ui/button';
import { Combobox } from '@/components/ui/combobox';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { t } from '@/i18n';
import { api } from '@/lib/api';
import { cn, toastError } from '@/lib/utils';
import type { ServiceOption } from '../create';
import { DIALOG, DialogHead } from './invoice-number-dialog';
import { BTN, FIELD } from './ob';

/** Nilai awal isian dialog: dari teks cari popover katalog, atau dari baris item yang sedang diisi. */
export interface QuickServiceDraft {
    name: string;
    price: number;
}

/**
 * Pintasan "Simpan sebagai layanan baru" dari pemilih katalog per baris di editor invoice: nama,
 * tipe, dan harga (Rupiah bulat, seperti Master Data › Layanan). Disimpan lewat POST /services yang
 * sama (StoreServiceRequest); pemanggil mengisikan layanan baru ke baris itu.
 */
export function QuickServiceDialog({
    open,
    draft,
    types,
    onOpenChange,
    onCreated,
}: {
    open: boolean;
    draft: QuickServiceDraft;
    /** Tipe layanan yang sah (ServiceController::TYPES). */
    types: string[];
    onOpenChange: (open: boolean) => void;
    onCreated: (service: ServiceOption) => void;
}) {
    const [name, setName] = React.useState('');
    const [type, setType] = React.useState('');
    const [price, setPrice] = React.useState(0);
    const [errors, setErrors] = React.useState<{ name?: string; type?: string; price?: string }>({});
    const [saving, setSaving] = React.useState(false);

    React.useEffect(() => {
        if (!open) return;
        setName(draft.name);
        setType('');
        setPrice(draft.price);
        setErrors({});
        // eslint-disable-next-line react-hooks/exhaustive-deps -- hanya saat dialog dibuka
    }, [open]);

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();
        // Dialog dirender di luar <form> editor, tetapi event React tetap merambat lewat portal.
        e.stopPropagation();
        setSaving(true);
        setErrors({});
        try {
            const res = await api('/services', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, type, price }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                const fieldErrors = data.errors ? Object.fromEntries(Object.entries(data.errors as Record<string, string[]>).map(([k, v]) => [k, v[0]])) : {};
                if (fieldErrors.name || fieldErrors.type || fieldErrors.price) setErrors(fieldErrors);
                else toastError(Object.values(fieldErrors)[0] ?? data.message ?? t('Server membalas {{status}}.', { status: res.status }));
                return;
            }
            toast.success(t('Layanan {{name}} ditambahkan dan diisikan ke baris ini.', { name: data.service.name }));
            onCreated(data.service as ServiceOption);
            onOpenChange(false);
        } catch (err) {
            toastError(err instanceof Error ? err.message : t('Layanan gagal disimpan.'));
        } finally {
            setSaving(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent size="md" hideClose className={DIALOG}>
                <DialogHead
                    title={t('Layanan baru')}
                    sub={t('Tersimpan di Master Data › Layanan dan langsung diisikan ke baris ini.')}
                    onClose={() => onOpenChange(false)}
                />
                <form onSubmit={submit} className={cn(FIELD, 'flex flex-col gap-4')}>
                    <Input
                        label={t('Nama Layanan *')}
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder={t('Contoh: Pembuatan NPWP Badan')}
                        maxLength={255}
                        autoFocus
                        error={errors.name}
                    />
                    <Combobox
                        label={t('Kategori *')}
                        options={types.map((value) => ({ value, label: t(value) }))}
                        value={type || null}
                        onChange={(v) => setType(v != null ? String(v) : '')}
                        placeholder={t('Pilih Kategori')}
                        clearable={false}
                        error={errors.type}
                    />
                    <CurrencyInput label={t('Harga *')} value={price} onChange={setPrice} error={errors.price} />
                    <div className="flex justify-end gap-2">
                        <Button type="button" variant="ghost" className={BTN.ghost} onClick={() => onOpenChange(false)}>
                            {t('Batal')}
                        </Button>
                        <Button type="submit" className={BTN.primary} loading={saving} disabled={!name.trim() || !type} icon={<Check className="h-4 w-4" />}>
                            {t('Simpan layanan')}
                        </Button>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    );
}
