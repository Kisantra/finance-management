import * as React from 'react';
import { Tabs, TabsPanel, Icons } from '@ds';
export const card = { group: 'Navigasi', height: 170 };
export default function Demo() {
    const [tab, setTab] = React.useState('semua');
    const { Receipt, Banknote } = Icons;
    return (
        <div className="grid gap-4">
            <Tabs value={tab} onChange={setTab} items={[
                { value: 'semua', label: 'Semua' },
                { value: 'masuk', label: 'Pemasukan', icon: <Receipt className="h-4 w-4" /> },
                { value: 'keluar', label: 'Pengeluaran', icon: <Banknote className="h-4 w-4" />, badge: 3 },
            ]} />
            <TabsPanel value="semua" activeValue={tab}><p className="text-sm text-ob-ink-2">Semua transaksi bulan ini.</p></TabsPanel>
            <TabsPanel value="masuk" activeValue={tab}><p className="text-sm text-ob-ink-2">Hanya pemasukan.</p></TabsPanel>
            <TabsPanel value="keluar" activeValue={tab}><p className="text-sm text-ob-ink-2">Hanya pengeluaran.</p></TabsPanel>
        </div>
    );
}
