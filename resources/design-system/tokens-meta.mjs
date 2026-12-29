/*
 * Catatan pemakaian token & pasangan kontras untuk tokens.json. Nilai token TIDAK ditulis di sini:
 * build.mjs membacanya langsung dari resources/design-system/tokens.css (blok .ob-light dan .dark).
 */

/** Catatan pakai per token --ob-*. `on` = pasangan teks/latar yang diperiksa kontrasnya (tiap tema). */
export const OB_TOKENS = {
    page: { usage: 'Latar halaman (dasar main). Lapisan paling bawah.' },
    rail: { usage: 'Rel navigasi, pil kontrol header, wadah grup pil (Tabs, SegmentedControl, Pagination).' },
    card: { usage: 'Semua kartu, dialog, sheet, dan panel melayang. Lapisan di atas page.' },
    inner: { usage: 'Isi kartu: baris, input, kotak keterangan (JournalBox, FinancingHint). Lapisan di atas card.' },
    chip: { usage: 'Chip, tile ikon, skeleton, avatar, jalur switch. Lapisan di atas inner.' },
    hover: { usage: 'Latar hover baris dan item menu.' },
    ink: { usage: 'Teks utama pada page, rail, card, inner, chip, dan hover.', on: ['page', 'rail', 'card', 'inner', 'chip', 'hover'], min: 4.5 },
    'ink-2': { usage: 'Teks sekunder (label, deskripsi) pada page, rail, card, inner, chip, dan hover.', on: ['page', 'rail', 'card', 'inner', 'chip', 'hover'], min: 4.5 },
    'ink-3': { usage: 'Teks paling redup (hint, kepala tabel, keterangan) pada page, rail, card, inner, dan chip. Jangan meredupkan teks dengan opasitas.', on: ['page', 'rail', 'card', 'inner', 'chip', 'hover'], min: 4.5 },
    line: { usage: 'Tepi 1 px lazim (kartu, kontrol). Dekoratif: pembeda lapisan utama tetap selisih warna permukaan.', on: ['card'], min: 3, nonText: true },
    'line-soft': { usage: 'Pemisah baris tabel/daftar (tepi paling halus).', on: ['card'], min: 3, nonText: true },
    'line-strong': { usage: 'Tepi kontrol dan zona unggah putus-putus.', on: ['card', 'inner'], min: 3, nonText: true },
    invert: { usage: 'Latar terbalik: pil aktif (Tabs, SegmentedControl, Pagination) dan tooltip. Hitam di terang, putih di gelap. Teksnya invert-ink.' },
    'invert-ink': { usage: 'Teks di atas invert.', on: ['invert'], min: 4.5 },
    pos: { usage: 'Nada status: uang masuk, lunas, berhasil. Teks/ikon pada card dan inner; chip memakai latar pos 12 persen.', on: ['card', 'inner'], min: 4.5 },
    neg: { usage: 'Nada status: uang keluar, jatuh tempo dekat. Teks/ikon pada card dan inner.', on: ['card', 'inner'], min: 4.5 },
    wait: { usage: 'Nada status: menunggu (review, persetujuan). Teks/ikon pada card dan inner.', on: ['card', 'inner'], min: 4.5 },
    late: { usage: 'Nada status: lewat tempo, gagal, destruktif. Teks/ikon dan tepi galat pada card dan inner.', on: ['card', 'inner'], min: 4.5 },
    act: { usage: 'Nada status: aktif, terkirim, informasi; juga tautan (variant link). Teks/ikon pada card dan inner.', on: ['card', 'inner'], min: 4.5 },
    'act-fill': { usage: 'Satu-satunya aksen: tombol primer (teks putih), cincin fokus, hari terpilih, switch/checkbox aktif. Nilai sama di kedua tema. Cincin fokus memakai offset page.', on: ['card', 'page'], min: 3, nonText: true, white: true },
    badge: { usage: 'Latar badge hitungan menunggu kecil di rel; teksnya badge-ink.' },
    'badge-ink': { usage: 'Teks di atas badge.', on: ['badge'], min: 4.5 },
    'bar-past': { usage: 'Batang grafik periode lalu (CashFlowChart).' },
    'bar-now': { usage: 'Batang grafik periode berjalan (CashFlowChart).' },
    hatch: { usage: 'Garis tekstur .ob-hatch: pengeluaran, di luar rentang, placeholder.' },
    'hatch-edge': { usage: 'Tepi tekstur .ob-hatch.' },
    scroll: { usage: 'Jempol gulir .ob-scroll.' },
};

export const FONT_STACK = '"Plus Jakarta Sans", ui-sans-serif, system-ui, "PingFang SC", "Microsoft YaHei", "Noto Sans SC", sans-serif';

export const TYPE_STYLES = [
    { name: 'page-title', fontSize: '26px', fontWeight: 600, lineHeight: 1.25, letterSpacing: '-0.01em', usage: 'Judul halaman (PageHeader), tanpa gradient.', sample: 'Pemasukan & Pengeluaran' },
    { name: 'hero-number', fontSize: '40px', fontWeight: 600, usage: 'Angka pahlawan ringkasan. Angka tabular.', sample: 'Rp 1.500.000' },
    { name: 'stat-value', fontSize: '24px', fontWeight: 600, usage: 'Nilai kartu statistik (StatsCard).', sample: 'Rp 12.450.000' },
    { name: 'dialog-title', fontSize: '18px', fontWeight: 600, usage: 'Judul dialog dan sheet.', sample: 'Catat Pemasukan' },
    { name: 'widget-title', fontSize: '16px', fontWeight: 600, usage: 'Judul kartu, widget, FormSection.', sample: 'Invoice jatuh tempo' },
    { name: 'body', fontSize: '14px', fontWeight: 400, usage: 'Teks umum dan deskripsi PageHeader.', sample: 'Tagihan terbit bulan ini menunggu pembayaran.' },
    { name: 'label', fontSize: '13px', fontWeight: 500, usage: 'Label formulir dan hitungan header widget.', sample: 'Nama klien' },
    { name: 'caption', fontSize: '12px', fontWeight: 400, usage: 'Hint, galat, kepala tabel. Minimum 12 px.', sample: 'Wajib diisi sesuai NPWP' },
];

export const RADIUS = [
    { name: 'radius-micro', value: '4px', usage: 'Hanya Checkbox (kontrol mikro). Kelas rounded.' },
    { name: 'radius-tile', value: '8px', usage: 'Tile ikon dan tooltip. Kelas rounded-lg.' },
    { name: 'radius-control', value: '12px', usage: 'Input, item menu, skeleton, baris. Kelas rounded-xl.' },
    { name: 'radius-inner', value: '16px', usage: 'Kartu-dalam, panel melayang, EmptyState, JournalBox. Kelas rounded-2xl.' },
    { name: 'radius-card', value: '24px', usage: 'Kartu, dialog, sheet. Kelas rounded-3xl.' },
    { name: 'radius-pill', value: '9999px', usage: 'Tombol, chip, badge, grup pil, hitungan. Kelas rounded-full.' },
];

export const SPACING = [
    { name: 'space-card-padding', value: '22px', usage: 'Padding kartu (p-[22px]).' },
    { name: 'space-card-gap', value: '20px', usage: 'Celah antar kartu (gap-5).' },
    { name: 'size-widget-header', value: '32px', usage: 'Tinggi kepala widget agar baseline sejajar antar kartu.' },
    { name: 'size-field-height', value: '42px', usage: 'Tinggi kontrol formulir (Input, Combobox, DatePicker).' },
    { name: 'size-button-sm', value: '32px', usage: 'Tinggi Button size sm.' },
    { name: 'size-button-md', value: '40px', usage: 'Tinggi Button size md (bawaan).' },
    { name: 'size-button-lg', value: '44px', usage: 'Tinggi Button size lg.' },
    { name: 'size-button-xl', value: '48px', usage: 'Tinggi Button size xl.' },
    { name: 'size-rail-collapsed', value: '76px', usage: 'Lebar rel navigasi ringkas (ikon + badge).' },
    { name: 'size-rail-expanded', value: '260px', usage: 'Lebar rel navigasi lebar (ikon + label).' },
    { name: 'size-min-text', value: '12px', usage: 'Ukuran teks minimum di seluruh aplikasi.' },
];

export const SHADOW = [
    { name: 'shadow-floating', value: '0 20px 25px -5px rgba(0, 0, 0, 0.2), 0 8px 10px -6px rgba(0, 0, 0, 0.2)', usage: 'Satu-satunya bayangan: panel melayang (menu, popover, Combobox, kalender, Dialog, Sheet). Kartu dan kontrol tanpa bayangan. Di atas permukaan hampir hitam (halaman autentikasi) opasitas 40 persen.' },
];
