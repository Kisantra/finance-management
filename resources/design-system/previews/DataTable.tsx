import { DataTable, Badge } from '@ds';
export const card = { group: 'Tampilan data', height: 340 };
const rows = [
    { no: '001/INV/CTH-ABC/I/2026', klien: 'PT Contoh Sejahtera', total: 12500000, status: 'Lunas' },
    { no: '002/INV/CTH-NUS/I/2026', klien: 'CV Nusantara Contoh', total: 4200000, status: 'Terbit' },
    { no: '003/INV/CTH-MJB/I/2026', klien: 'PT Maju Bersama Contoh', total: 8750000, status: 'Sebagian' },
];
const columns = [
    { accessorKey: 'no', header: 'Nomor' },
    { accessorKey: 'klien', header: 'Klien' },
    { accessorKey: 'total', header: 'Total', cell: ({ getValue }: any) => 'Rp ' + Number(getValue()).toLocaleString('id-ID') },
    { accessorKey: 'status', header: 'Status', cell: ({ getValue }: any) => <Badge variant={getValue() === 'Lunas' ? 'green' : 'blue'}>{getValue()}</Badge> },
];
export default function Demo() {
    return (
        <div className="max-w-2xl">
            <DataTable columns={columns} data={rows} onSortingChange={() => {}} pagination={{ current_page: 1, last_page: 3, per_page: 3, total: 8, from: 1, to: 3 }} onPageChange={() => {}} />
        </div>
    );
}
