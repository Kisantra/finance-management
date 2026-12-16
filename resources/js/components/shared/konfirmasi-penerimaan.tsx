import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { t } from '@/i18n';

interface Props {
    errors: Record<string, string | undefined>;
    loading: boolean;
    onCancel: () => void;
    onConfirm: (token: string) => void;
}

export function KonfirmasiPenerimaan({ errors, loading, onCancel, onConfirm }: Props) {
    const token = errors.konfirmasi_penerimaan;
    if (!token || !errors.penerimaan) return null;

    return (
        <ConfirmDialog
            open
            variant="warning"
            title={t('Penerimaan sudah tercatat?')}
            description={errors.penerimaan}
            cancelLabel={t('Periksa kembali')}
            confirmLabel={t('Simpan terpisah')}
            loading={loading}
            onOpenChange={(open) => { if (!open) onCancel(); }}
            onConfirm={() => onConfirm(token)}
        />
    );
}
