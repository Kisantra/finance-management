import { Button, Popover, PopoverContent, PopoverTrigger } from '@ds';
export const card = { group: 'Overlay', height: 230 };
export default function Demo() {
    return (
        <Popover defaultOpen>
            <PopoverTrigger asChild><Button variant="outline">Filter</Button></PopoverTrigger>
            <PopoverContent align="start" className="w-64"><p className="text-sm text-ob-ink">Pilih status dan rentang tanggal untuk mempersempit daftar.</p></PopoverContent>
        </Popover>
    );
}
