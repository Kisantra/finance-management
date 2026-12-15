import { FlowScene, flowSceneFrames, Intro, Outro } from '../components/scenes';
import { buildTutorial, type Tutorials, walk } from '../components/tutorial';
import { ROLES } from '../roles';
import { guide } from './guide';
import { CLASSIFY_STEPS, EXPORT_STEPS, PERIOD_STEPS, SAVE_STEPS, TRACE_STEPS } from './steps';

const outro = { id: 'outro', frames: 90, node: <Outro where="Laporan › Laporan Pertambangan" action="Unduh Excel" /> };

export const TUTORIALS: Tutorials = {
    fm: buildTutorial('MiningFinanceManager', ROLES.fm, [
        {
            id: 'intro',
            frames: 120,
            node: <Intro module={guide.title} role={ROLES.fm} title="Mengisi draf pertambangan" summary="Pilih periode, petakan transaksi, dan periksa sumber angka sebelum mengunduh Excel." />,
            chapter: 'Pengantar',
        },
        walk('period', PERIOD_STEPS, ROLES.fm, 'Periode'),
        walk('classification', CLASSIFY_STEPS, ROLES.fm, 'Analisis transaksi'),
        walk('save', SAVE_STEPS, ROLES.fm, 'Isi dan simpan draf'),
        walk('trace', TRACE_STEPS, ROLES.fm, 'Periksa sumber'),
        walk('excel', EXPORT_STEPS, ROLES.fm, 'Unduh Excel'),
        outro,
    ]),
    admin: buildTutorial('MiningAdmin', ROLES.admin, [
        {
            id: 'intro',
            frames: 120,
            node: <Intro module={guide.title} role={ROLES.admin} title="Meninjau laporan pertambangan" summary="Telusuri asal angka dan periksa status laporan sebelum menetapkan final." />,
            chapter: 'Pengantar',
        },
        walk('period', PERIOD_STEPS, ROLES.admin, 'Periode'),
        walk('classification', CLASSIFY_STEPS, ROLES.admin, 'Analisis transaksi'),
        walk('save', SAVE_STEPS, ROLES.admin, 'Isi dan simpan draf'),
        walk('trace', TRACE_STEPS, ROLES.admin, 'Periksa sumber'),
        {
            id: 'review',
            frames: flowSceneFrames(guide.flow!),
            node: <FlowScene flow={guide.flow!} title="Meninjau dan menetapkan final" subtitle="Periksa periode, revisi, kelengkapan, dan temuan validasi sebelum menetapkan final." />,
            chapter: 'Peninjauan',
        },
        walk('excel', EXPORT_STEPS, ROLES.admin, 'Unduh Excel'),
        outro,
    ]),
};
