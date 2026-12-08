import { Avatar, AvatarFallback } from '@ds';
export const card = { group: 'Tampilan data', height: 110 };
export default function Demo() {
    return (
        <div className="flex items-center gap-3">
            <Avatar><AvatarFallback>BS</AvatarFallback></Avatar>
            <Avatar className="h-12 w-12"><AvatarFallback className="text-sm">CS</AvatarFallback></Avatar>
            <div className="flex -space-x-2">
                {['AN', 'DP', 'RK'].map((n) => <Avatar key={n} className="h-8 w-8 ring-2 ring-ob-card"><AvatarFallback className="text-[11px]">{n}</AvatarFallback></Avatar>)}
            </div>
        </div>
    );
}
