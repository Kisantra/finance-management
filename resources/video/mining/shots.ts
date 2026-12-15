import type { Box } from '../components/walkthrough';
import analysisChanges from './screens/analysis-changes.webp';
import analysisList from './screens/analysis-list.webp';
import analysisMenu from './screens/analysis-menu.webp';
import analysisPick from './screens/analysis-pick.webp';
import dataSources from './screens/data-sources.webp';
import draftSave from './screens/draft-save.webp';
import excelDownload from './screens/excel-download.webp';
import manualCell from './screens/manual-cell.webp';
import manualEntry from './screens/manual-entry.webp';
import reportStart from './screens/report-start.webp';
import transactionSources from './screens/transaction-sources.webp';

/** Kotak fokus dalam piksel CSS pada viewport 1280 × 720. Gambar DPR 2 memakai data contoh. */
export const SHOTS = {
    'report-start': {
        period: { x: 297, y: 159, w: 166, h: 32 },
        manage: { x: 989, y: 205, w: 136, h: 32 },
    },
    'analysis-menu': {
        analysis: { x: 942, y: 286, w: 175, h: 36 },
        manage: { x: 989, y: 205, w: 136, h: 32 },
    },
    'analysis-list': {
        dialog: { x: 192, y: 36, w: 896, h: 648 },
        solar: { x: 217, y: 372, w: 419, h: 20 },
        rental: { x: 217, y: 490, w: 419, h: 20 },
        picker: { x: 704, y: 397, w: 359, h: 42 },
    },
    'analysis-pick': {
        option: { x: 713, y: 490, w: 341, h: 36 },
        picker: { x: 704, y: 397, w: 359, h: 42 },
    },
    'analysis-changes': {
        changes: { x: 217, y: 312, w: 846, h: 151 },
        done: { x: 983, y: 629, w: 80, h: 40 },
    },
    'manual-cell': {
        tab: { x: 474, y: 332, w: 185, h: 58 },
        cell: { x: 812, y: 587, w: 192, h: 44 },
    },
    'manual-entry': {
        value: { x: 484, y: 354, w: 355, h: 42 },
        apply: { x: 745, y: 519, w: 94, h: 40 },
    },
    'draft-save': {
        save: { x: 1105, y: 155, w: 138, h: 40 },
    },
    'data-sources': {
        address: { x: 587, y: 606, w: 88, h: 32 },
    },
    'transaction-sources': {
        dialog: { x: 384, y: 180, w: 512, h: 360 },
    },
    'excel-download': {
        download: { x: 860, y: 205, w: 121, h: 32 },
    },
} satisfies Record<string, Record<string, Box>>;

export type ShotName = keyof typeof SHOTS;

export const SCREENS: Record<ShotName, string> = {
    'analysis-changes': analysisChanges,
    'analysis-list': analysisList,
    'analysis-menu': analysisMenu,
    'analysis-pick': analysisPick,
    'data-sources': dataSources,
    'draft-save': draftSave,
    'excel-download': excelDownload,
    'manual-cell': manualCell,
    'manual-entry': manualEntry,
    'report-start': reportStart,
    'transaction-sources': transactionSources,
};
