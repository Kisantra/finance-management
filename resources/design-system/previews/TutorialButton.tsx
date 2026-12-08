import { Button, Icons } from '@ds';
export const card = { group: 'Domain', height: 110 };
/* Rendisi statis: komponen asli membuka dialog video panduan (pustaka Remotion + registri panduan aplikasi). */
export default function Demo() {
    const { CircleHelp } = Icons;
    return (
        <div>
            <p className="mb-2 text-[11px] uppercase tracking-wide text-ob-ink-3">Rendisi statis</p>
            <Button variant="outline" icon={<CircleHelp className="h-4 w-4" />}>Tutorial</Button>
        </div>
    );
}
