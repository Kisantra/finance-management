import { Button, Icons, PageHeader } from '@ds';
export const card = { group: 'Tata letak', height: 130 };
export default function Demo() {
    const { Plus } = Icons;
    return (
        <PageHeader title="Klien" description="Kelola data klien dan informasi kontak"
            action={<Button size="sm" icon={<Plus className="h-4 w-4" />}>Tambah Klien</Button>} />
    );
}
