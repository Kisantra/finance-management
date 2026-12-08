import { Badge } from '@ds';
export const card = { group: 'Aksi', height: 110 };
export default function Demo() {
    return (
        <div className="flex flex-col gap-3">
            <div className="flex flex-wrap gap-2">
                <Badge>Default</Badge><Badge variant="green">Lunas</Badge><Badge variant="blue">Terkirim</Badge>
                <Badge variant="yellow">Menunggu</Badge><Badge variant="orange">Jatuh tempo</Badge><Badge variant="red">Ditolak</Badge>
                <Badge variant="zinc">Draft</Badge><Badge variant="outline">Pendanaan</Badge>
            </div>
            <div className="flex flex-wrap items-center gap-2">
                <Badge size="sm" variant="green">sm</Badge><Badge size="md" variant="green">md</Badge><Badge size="lg" variant="green">lg</Badge>
            </div>
        </div>
    );
}
