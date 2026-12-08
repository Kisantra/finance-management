import { ScrollArea } from '@ds';
export const card = { group: 'Tata letak', height: 230 };
export default function Demo() {
    return (
        <ScrollArea className="h-44 max-w-sm rounded-2xl border border-ob-line bg-ob-card">
            <ul className="divide-y divide-ob-line-soft px-4 text-sm text-ob-ink">
                {Array.from({ length: 12 }, (_, i) => <li key={i} className="py-2.5">Invoice 00{i + 1}/INV/CTH-XYZ/I/2026</li>)}
            </ul>
        </ScrollArea>
    );
}
