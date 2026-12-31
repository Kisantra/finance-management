/*
 * Pintu masuk bundel Design System: semua komponen katalog diekspor ke window.KisantraObsidian.
 * Dibangun oleh resources/design-system/build.mjs (esbuild). Bukan bagian bundel aplikasi.
 */
import {
    ArrowDownLeft, ArrowUpRight, Banknote, Bell, Check, ChevronRight, CircleHelp, Download, FileText, History, ScanText, Sparkles, X,
    Landmark, Pencil, Plus, Receipt, Search, Settings, Trash2, Upload, Users, Wallet,
} from 'lucide-react';

export { AppLink } from '@/components/app-link';
export { PasswordInput, AuthStatus, AuthIcon, AuthLink } from '@/components/auth/auth-form';
export { CashFlowChart, CashFlowChartSkeleton, compactRupiah } from '@/components/dashboard/cash-flow-chart';
export { Widget, WidgetLink, ScrollList, WidgetEmpty, WidgetError, StatusPill } from '@/components/dashboard/widget';
export { LanguageSwitcher } from '@/components/language-switcher';

export { Autocomplete } from '@/components/ui/autocomplete';
export { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
export { Badge, badgeVariants } from '@/components/ui/badge';
export { Button, buttonVariants } from '@/components/ui/button';
export { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
export { Checkbox } from '@/components/ui/checkbox';
export { ColorInput } from '@/components/ui/color-input';
export { Combobox } from '@/components/ui/combobox';
export { DatePicker } from '@/components/ui/date-picker';
export {
    Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogOverlay,
    DialogPortal, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog';
export {
    DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem,
    DropdownMenuLabel, DropdownMenuPortal, DropdownMenuRadioGroup, DropdownMenuRadioItem,
    DropdownMenuSeparator, DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
export { Input } from '@/components/ui/input';
export { Label } from '@/components/ui/label';
export { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
export { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
export { SegmentedControl } from '@/components/ui/segmented-control';
export { Separator } from '@/components/ui/separator';
export {
    Sheet, SheetBody, SheetClose, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetOverlay,
    SheetPortal, SheetTitle, SheetTrigger,
} from '@/components/ui/sheet';
export { Skeleton } from '@/components/ui/skeleton';
export { Slider } from '@/components/ui/slider';
export { Switch } from '@/components/ui/switch';
export { Tabs, TabsPanel } from '@/components/ui/tabs';
export { Textarea } from '@/components/ui/textarea';
export { t } from '@/i18n';
export { Tooltip, TooltipButton, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

export { BankLogo } from '@/components/shared/bank-logo';
export { ConfirmDialog } from '@/components/shared/confirm-dialog';
export { CurrencyInput } from '@/components/shared/currency-input';
export { DataTable, DocumentTable } from '@/components/shared/data-table';
export { EmptyState } from '@/components/shared/empty-state';
export { FilePreviewDialog, AttachmentPreviewButton, isImageFilename, isPdfFilename } from '@/components/shared/file-preview-dialog';
export { FilePicker, FileUpload } from '@/components/shared/file-upload';
export {
    FinancingBadge, FinancingHint, ManagedByNote, withFinancingGroup, isFinancingCategory, quickAddParents,
    managedByLabel, FINANCING_SECTION,
} from '@/components/shared/financing';
export { FormSection } from '@/components/shared/form-section';
export { JournalBox, JOURNAL_CAPTION } from '@/components/shared/journal-box';
export { PageHeader } from '@/components/shared/page-header';
export { Pagination } from '@/components/shared/pagination';
export { QuickAddCategoryDialog } from '@/components/shared/quick-add-category-dialog';
export { StatsCard, type StatsCardProps } from '@/components/shared/stats-card';

export { BANKS, findBank, bankLogoUrl } from '@/lib/banks';
export { cashJournal, transferJournal, paymentJournal, splitCashJournal, JOURNAL_ACCOUNTS } from '@/lib/journal';
export { formatCurrency, cn } from '@/lib/utils';

export {
    InvoiceStatusPill, DebitNoteChip, OverdueChip, Avatar as InvoiceAvatar, SumRow, CARD, FIELD, FIELD_SM, BTN, SURFACE,
    rp, rpSen, usd, shortDate, longDate, initials,
} from '@/pages/invoices/components/ob';
export { LoanStatusPill } from '@/pages/loans/components/pjm';
export { ReceivableStatusPill } from '@/pages/receivables/components/ptg';
export { ReimbursementStatusPill, PersonAvatar } from '@/pages/reimbursements/components/rb';

/** Ikon lucide yang dipakai pratinjau (bukan komponen katalog). */
export const Icons = {
    ArrowDownLeft, ArrowUpRight, Banknote, Bell, Check, ChevronRight, CircleHelp, Download, FileText, History, ScanText, Sparkles, X,
    Landmark, Pencil, Plus, Receipt, Search, Settings, Trash2, Upload, Users, Wallet,
};
