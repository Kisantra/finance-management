import { FolderOpen, Plus, Tag } from 'lucide-react';
import * as React from 'react';
import { Button } from '@/components/ui/button';
import { Combobox } from '@/components/ui/combobox';
import {
    Dialog,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { t } from '@/i18n';
import { companyUrl } from '@/lib/company';

export interface QuickAddCategoryResult {
    id: number;
    label: string;
    parentId: number | null;
    formattedLabel: string;
    isGroup: boolean;
}

interface Props {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    type: 'income' | 'expense';
    parentOptions: Array<{ value: number; label: string }>;
    onAdded: (result: QuickAddCategoryResult) => void;
}

type Mode = 'child' | 'group';

export function QuickAddCategoryDialog({ open, onOpenChange, type, parentOptions, onAdded }: Props) {
    const [mode, setMode] = React.useState<Mode>('child');
    const [label, setLabel] = React.useState('');
    const [parentId, setParentId] = React.useState<number | null>(null);
    const [saving, setSaving] = React.useState(false);
    const [errors, setErrors] = React.useState<{ label?: string; parent_id?: string }>({});

    React.useEffect(() => {
        if (!open) {
            setMode(parentOptions.length ? 'child' : 'group');
            setLabel('');
            setParentId(null);
            setErrors({});
        }
    }, [open, parentOptions.length]);

    const switchMode = (next: Mode) => {
        setMode(next);
        setErrors({});
    };

    const handleSave = async () => {
        const newErrors: { label?: string; parent_id?: string } = {};
        if (!label.trim()) newErrors.label = t('Nama kategori wajib diisi');
        if (mode === 'child' && !parentId) newErrors.parent_id = t('Pilih kategori utama');
        if (Object.keys(newErrors).length) { setErrors(newErrors); return; }

        setSaving(true);
        setErrors({});
        try {
            const csrf = document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content ?? '';
            const body: Record<string, unknown> = { label: label.trim(), type };
            if (mode === 'child') body.parent_id = parentId;

            const res = await fetch(companyUrl('/transaction-categories'), {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json',
                    'X-CSRF-TOKEN': csrf,
                },
                body: JSON.stringify(body),
            });
            const json = await res.json().catch(() => ({}));
            if (!res.ok) {
                setErrors({
                    label: json?.errors?.label?.[0],
                    parent_id: json?.errors?.parent_id?.[0],
                });
                return;
            }
            const newParentId = (json.parent_id as number | null) ?? null;
            const isGroup = !newParentId;
            onAdded({
                id: json.id as number,
                label: json.label as string,
                parentId: newParentId,
                formattedLabel: isGroup ? (json.label as string) : `↳ ${json.label as string}`,
                isGroup,
            });
        } catch {
            setErrors({ label: t('Terjadi kesalahan jaringan') });
        } finally {
            setSaving(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent size="sm" aria-describedby={undefined}>
                <DialogHeader>
                    <div className="flex items-center gap-3 py-1">
                        <div className="h-9 w-9 rounded-lg flex items-center justify-center shrink-0 bg-ob-chip text-ob-ink-2">
                            <Plus className="w-4 h-4" />
                        </div>
                        <DialogTitle>{t('Tambah Kategori')}</DialogTitle>
                    </div>
                </DialogHeader>

                <div className="px-6 py-4 space-y-4">
                    {/* Mode toggle — trek pil Obsidian, sama dengan SegmentedControl variant="pill". */}
                    <SegmentedControl<Mode>
                        variant="pill"
                        value={mode}
                        onChange={switchMode}
                        options={[
                            { value: 'child', label: t('Subkategori'), icon: <Tag className="w-3 h-3 shrink-0" /> },
                            { value: 'group', label: t('Kategori utama'), icon: <FolderOpen className="w-3 h-3 shrink-0" /> },
                        ]}
                    />

                    {mode === 'child' && (
                        <Combobox
                            label={t('Kategori utama')}
                            options={parentOptions}
                            value={parentId ?? undefined}
                            onChange={(v) => setParentId(v ? Number(v) : null)}
                            placeholder={t('Pilih kategori utama')}
                            error={errors.parent_id}
                            emptyText={t('Buat kategori utama terlebih dahulu.')}
                        />
                    )}

                    {mode === 'group' && (
                        <p className="text-xs text-ob-ink-3">
                            {t('Saat mencatat transaksi, pilih subkategori di dalam kategori utama ini.')}
                        </p>
                    )}

                    <Input
                        label={mode === 'child' ? t('Nama subkategori') : t('Nama kategori utama')}
                        value={label}
                        onChange={(e) => setLabel(e.target.value)}
                        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void handleSave(); } }}
                        placeholder={
                            mode === 'child'
                                ? (type === 'income' ? t('Contoh: Pendapatan Jasa') : t('Contoh: Biaya Operasional'))
                                : (type === 'income' ? t('Contoh: Pendapatan') : t('Contoh: Biaya'))
                        }
                        error={errors.label}
                        autoFocus
                    />
                </div>

                <DialogFooter>
                    <Button type="button" variant="zinc" size="sm" onClick={() => onOpenChange(false)} disabled={saving}>
                        {t('Batal')}
                    </Button>
                    <Button type="button" variant="primary" size="sm" disabled={saving} onClick={() => void handleSave()}>
                        {saving ? t('Menyimpan…') : t('Tambah')}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
