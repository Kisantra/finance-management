/// <reference types="vite/client" />

import { ArrowDownUp, CircleHelp, FileText, ListFilter, Paperclip, Plus, Trash2 } from 'lucide-react';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { ConfirmDialog as ClientConfirmation } from '@/components/shared/confirm-dialog';
import { FilePreviewDialog as AttachmentDialog } from '@/components/shared/file-preview-dialog';
import { QuickAddCategoryDialog as CategoryDialog, type QuickAddCategoryResult } from '@/components/shared/quick-add-category-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Dialog as Modal,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import {
    DropdownMenu as Menu,
    DropdownMenuContent,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Popover as FilterPopover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
    Sheet as Drawer,
    SheetBody,
    SheetClose,
    SheetContent,
    SheetDescription,
    SheetFooter,
    SheetHeader,
    SheetTitle,
    SheetTrigger,
} from '@/components/ui/sheet';
import { Switch } from '@/components/ui/switch';
import { Tooltip as Hint, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { t } from '@/i18n';
import { formatCurrency } from '@/lib/utils';
import receipt from '../../video/capture/fixtures/struk-taksi.jpg?inline';

const clientName = 'PT Contoh Sejahtera';
const receiptName = 'struk-taksi.jpg';
const invoiceRows = [
    { id: 'INV-001', isPaid: true },
    { id: 'INV-002', isPaid: false },
];

function useExternalDialog() {
    const trigger = useRef<HTMLButtonElement>(null);
    const [open, setOpen] = useState(false);

    function onOpenChange(next: boolean) {
        setOpen(next);
        if (!next) requestAnimationFrame(() => trigger.current?.focus());
    }

    return { trigger, open, onOpenChange };
}

export function Dialog() {
    const [open, setOpen] = useState(false);
    const [draft, setDraft] = useState('');
    const [savedName, setSavedName] = useState('');
    const [invalid, setInvalid] = useState(false);

    function onOpenChange(next: boolean) {
        setOpen(next);
        if (next) {
            setDraft('');
            setInvalid(false);
        }
    }

    function save(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const name = draft.trim();
        if (!name) {
            setInvalid(true);
            return;
        }
        setSavedName(name);
        onOpenChange(false);
    }

    return (
        <Modal open={open} onOpenChange={onOpenChange}>
            <div className="flex flex-wrap items-center gap-3">
                <DialogTrigger asChild>
                    <Button icon={<Plus className="size-4" aria-hidden="true" />}>{t('Tambah Klien')}</Button>
                </DialogTrigger>
                <p role="status" className="min-w-0 wrap-break-word text-sm text-ob-ink-2">{savedName || t('Belum ada klien')}</p>
            </div>
            <DialogContent size="md">
                <form noValidate onSubmit={save}>
                    <DialogHeader>
                        <DialogTitle>{t('Tambah Klien')}</DialogTitle>
                        <DialogDescription>{t('Isi nama klien untuk menambahkannya ke contoh ini.')}</DialogDescription>
                    </DialogHeader>
                    <div className="px-6 py-5">
                        <Input
                            label={t('Nama Klien *')}
                            placeholder={clientName}
                            value={draft}
                            required
                            aria-invalid={invalid}
                            onChange={(event) => {
                                setDraft(event.target.value);
                                setInvalid(false);
                            }}
                            error={invalid ? t('Nama klien wajib diisi') : undefined}
                        />
                    </div>
                    <DialogFooter>
                        <DialogClose asChild><Button type="button" variant="outline">{t('Batal')}</Button></DialogClose>
                        <Button type="submit">{t('Simpan')}</Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Modal>
    );
}

export function ConfirmDialog() {
    const { trigger, open, onOpenChange } = useExternalDialog();
    const [deleted, setDeleted] = useState(false);

    return (
        <div className="flex flex-wrap items-center justify-between gap-3">
            <p role="status" className="text-sm text-ob-ink-2">{deleted ? t('Klien berhasil dihapus.') : clientName}</p>
            <Button
                ref={trigger}
                variant={deleted ? 'outline' : 'red'}
                aria-haspopup={deleted ? undefined : 'dialog'}
                onClick={() => deleted ? setDeleted(false) : onOpenChange(true)}
            >
                {!deleted && <Trash2 className="size-4" aria-hidden="true" />}
                {deleted ? t('Pulihkan contoh') : t('Hapus Klien')}
            </Button>
            <ClientConfirmation
                open={open}
                onOpenChange={onOpenChange}
                title={t('Hapus {{name}}?', { name: clientName })}
                description={t('Klien ini akan dihapus dari daftar contoh.')}
                onConfirm={() => {
                    setDeleted(true);
                    onOpenChange(false);
                }}
            />
        </div>
    );
}

export function Sheet() {
    const principal = formatCurrency(10_000_000);

    return (
        <Drawer>
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <p className="text-sm font-medium">{t('Pinjaman karyawan')}</p>
                    <p className="text-sm text-ob-ink-2">{principal}</p>
                </div>
                <SheetTrigger asChild><Button variant="outline">{t('Buka rincian')}</Button></SheetTrigger>
            </div>
            <SheetContent size="md">
                <SheetHeader>
                    <SheetTitle>{t('Pinjaman karyawan')}</SheetTitle>
                    <SheetDescription>{t('Rincian pinjaman contoh.')}</SheetDescription>
                </SheetHeader>
                <SheetBody>
                    <dl className="grid gap-4 rounded-2xl bg-ob-inner p-4 text-sm">
                        <div className="flex justify-between gap-4"><dt className="text-ob-ink-2">{t('Pokok')}</dt><dd className="font-medium">{principal}</dd></div>
                        <div className="flex justify-between gap-4"><dt className="text-ob-ink-2">{t('Tenor (bulan)')}</dt><dd>10</dd></div>
                        <div className="flex justify-between gap-4"><dt className="text-ob-ink-2">{t('Status')}</dt><dd><Badge variant="blue">{t('Aktif')}</Badge></dd></div>
                    </dl>
                </SheetBody>
                <SheetFooter>
                    <SheetClose asChild><Button variant="outline">{t('Tutup')}</Button></SheetClose>
                </SheetFooter>
            </SheetContent>
        </Drawer>
    );
}

export function QuickAddCategoryDialog() {
    const { trigger, open, onOpenChange } = useExternalDialog();
    const [categories, setCategories] = useState<QuickAddCategoryResult[]>([]);
    const initialGroups = [
        { value: 1, label: t('Beban Operasional') },
        { value: 2, label: t('Transportasi') },
    ];
    const parentOptions = [
        ...initialGroups,
        ...categories.filter((category) => category.isGroup).map((category) => ({ value: category.id, label: category.label })),
    ];

    return (
        <div className="flex flex-col items-start gap-3">
            <Button ref={trigger} aria-haspopup="dialog" icon={<Plus className="size-4" aria-hidden="true" />} onClick={() => onOpenChange(true)}>
                {t('Tambah Kategori')}
            </Button>
            <ul aria-live="polite" className="flex min-w-0 flex-wrap gap-2" aria-label={t('Kategori')}>
                {initialGroups.map((category) => <li key={category.value}><Badge variant="zinc">{category.label}</Badge></li>)}
                {categories.map((category) => (
                    <li key={category.id} className="min-w-0 wrap-break-word"><Badge variant="zinc">{category.formattedLabel}</Badge></li>
                ))}
            </ul>
            <CategoryDialog
                open={open}
                onOpenChange={onOpenChange}
                type="expense"
                parentOptions={parentOptions}
                onAdded={(category) => {
                    setCategories((previous) => [...previous, category]);
                    onOpenChange(false);
                }}
            />
        </div>
    );
}

export function FilePreviewDialog() {
    const { trigger, open, onOpenChange } = useExternalDialog();
    const [fileUrl, setFileUrl] = useState('');

    useEffect(() => {
        // A blob URL also works in the viewer's "Buka tab baru" link.
        const bytes = Uint8Array.from(atob(receipt.split(',')[1]), (byte) => byte.charCodeAt(0));
        const url = URL.createObjectURL(new Blob([bytes], { type: 'image/jpeg' }));
        setFileUrl(url);
        return () => URL.revokeObjectURL(url);
    }, []);

    return (
        <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2 text-sm text-ob-ink-2"><FileText className="size-4" aria-hidden="true" />{receiptName}</span>
            <Button
                ref={trigger}
                variant="outline"
                aria-haspopup="dialog"
                icon={<Paperclip className="size-4" aria-hidden="true" />}
                disabled={!fileUrl}
                onClick={() => onOpenChange(true)}
            >
                {t('Lihat Lampiran')}
            </Button>
            <AttachmentDialog open={open} onOpenChange={onOpenChange} fileName={receiptName} fileUrl={fileUrl} />
        </div>
    );
}

export function Popover() {
    const filterId = useId();
    const [open, setOpen] = useState(false);
    const [paidOnly, setPaidOnly] = useState(false);
    const [draft, setDraft] = useState(false);
    const visibleInvoices = invoiceRows.filter((invoice) => !paidOnly || invoice.isPaid);

    return (
        <div className="flex flex-col items-start gap-3">
            <FilterPopover open={open} onOpenChange={(next) => { if (next) setDraft(paidOnly); setOpen(next); }}>
                <PopoverTrigger asChild>
                    <Button variant="outline" icon={<ListFilter className="size-4" aria-hidden="true" />}>{t('Filter status')}</Button>
                </PopoverTrigger>
                <PopoverContent align="start" aria-label={t('Filter status')} className="grid w-64 gap-3 p-4">
                    <div className="flex items-center justify-between gap-3">
                        <Label htmlFor={filterId}>{t('Hanya invoice lunas')}</Label>
                        <Switch id={filterId} checked={draft} onCheckedChange={setDraft} />
                    </div>
                    <Button size="sm" onClick={() => { setPaidOnly(draft); setOpen(false); }}>{t('Terapkan')}</Button>
                </PopoverContent>
            </FilterPopover>
            <ul aria-live="polite" className="grid w-full gap-2">
                {visibleInvoices.map((invoice) => (
                    <li key={invoice.id} className="flex items-center justify-between gap-3 rounded-xl bg-ob-inner px-3 py-2 text-sm">
                        {invoice.id}
                        <Badge variant={invoice.isPaid ? 'green' : 'blue'}>{invoice.isPaid ? t('Lunas') : t('Terbit')}</Badge>
                    </li>
                ))}
            </ul>
        </div>
    );
}

export function DropdownMenu() {
    const [order, setOrder] = useState('asc');
    const clients = ['PT Contoh Abadi', clientName];
    if (order === 'desc') clients.reverse();

    return (
        <div className="flex flex-col items-start gap-3">
            <Menu>
                <DropdownMenuTrigger asChild>
                    <Button variant="outline" icon={<ArrowDownUp className="size-4" aria-hidden="true" />}>{t('Urutkan klien')}</Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start">
                    <DropdownMenuRadioGroup value={order} onValueChange={setOrder}>
                        <DropdownMenuRadioItem value="asc">{t('Nama A–Z')}</DropdownMenuRadioItem>
                        <DropdownMenuRadioItem value="desc">{t('Nama Z–A')}</DropdownMenuRadioItem>
                    </DropdownMenuRadioGroup>
                </DropdownMenuContent>
            </Menu>
            <ul aria-live="polite" className="grid w-full gap-2">
                {clients.map((name) => <li key={name} className="rounded-xl bg-ob-inner px-3 py-2 text-sm">{name}</li>)}
            </ul>
        </div>
    );
}

export function Tooltip() {
    const [open, setOpen] = useState(false);

    return (
        <TooltipProvider>
            <div className="flex flex-wrap items-center gap-3">
                <Hint open={open} onOpenChange={setOpen}>
                    <TooltipTrigger asChild>
                        <Button size="icon" variant="outline" aria-label={t('Bantuan')} onClick={(event) => { event.preventDefault(); setOpen(true); }}>
                            <CircleHelp className="size-4" aria-hidden="true" />
                        </Button>
                    </TooltipTrigger>
                    <TooltipContent>{t('Nominal rupiah ditampilkan tanpa pecahan.')}</TooltipContent>
                </Hint>
                <span className="text-sm text-ob-ink-2">{formatCurrency(125_000)}</span>
            </div>
        </TooltipProvider>
    );
}
