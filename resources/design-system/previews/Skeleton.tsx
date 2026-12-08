import { Skeleton } from '@ds';
export const card = { group: 'Umpan balik', height: 170 };
export default function Demo() {
    return (
        <div className="max-w-sm space-y-3 rounded-3xl border border-ob-line bg-ob-card p-[22px]">
            <Skeleton className="h-5 w-1/2" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-3/4" />
        </div>
    );
}
