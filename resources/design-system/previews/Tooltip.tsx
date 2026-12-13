import { Button, Icons, t, Tooltip, TooltipButton, TooltipContent, TooltipProvider, TooltipTrigger } from '@ds';
export const card = { group: 'Overlay', height: 140 };
export default function Demo() {
    const { CircleHelp } = Icons;
    return (
        <TooltipProvider delayDuration={0}>
            <div className="flex items-center gap-4 pt-10">
                <Tooltip defaultOpen>
                    <TooltipTrigger asChild>
                        <Button size="icon" variant="outline" aria-label="Bantuan"><CircleHelp className="h-4 w-4" /></Button>
                    </TooltipTrigger>
                    <TooltipContent side="top">Keterangan singkat untuk tombol ikon.</TooltipContent>
                </Tooltip>
                <TooltipButton tip={t('Ubah')} variant="ghost" size="icon-sm"><Icons.Pencil className="h-4 w-4" /></TooltipButton>
                <span className="text-sm text-ob-ink-2">Arahkan kursor atau fokus ke tombol.</span>
            </div>
        </TooltipProvider>
    );
}
