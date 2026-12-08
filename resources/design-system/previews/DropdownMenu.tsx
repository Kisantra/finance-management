import { Button, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger, Icons } from '@ds';
export const card = { group: 'Overlay', height: 250 };
export default function Demo() {
    const { Pencil, Download, Trash2 } = Icons;
    return (
        <DropdownMenu defaultOpen modal={false}>
            <DropdownMenuTrigger asChild><Button variant="outline">Aksi</Button></DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-52">
                <DropdownMenuLabel>Invoice 001</DropdownMenuLabel>
                <DropdownMenuItem><Pencil className="h-4 w-4" /> Ubah</DropdownMenuItem>
                <DropdownMenuItem><Download className="h-4 w-4" /> Unduh PDF</DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem className="text-ob-late"><Trash2 className="h-4 w-4" /> Hapus</DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
