import { Pagination } from '@ds';
export const card = { group: 'Navigasi', height: 150 };
export default function Demo() {
    return (
        <div className="grid gap-6">
            <Pagination meta={{ current_page: 3, last_page: 12, per_page: 10, total: 118, from: 21, to: 30 }} onPageChange={() => {}} />
        </div>
    );
}
