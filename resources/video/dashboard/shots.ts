import staffTop from './screens/staff-top.webp';
import staffTrend from './screens/staff-trend.webp';
import staffWeekly from './screens/staff-weekly.webp';
import staffAccountOpen from './screens/staff-account-open.webp';
import staffAccount from './screens/staff-account.webp';
import staffRangeFirst from './screens/staff-range-first.webp';
import staffRange from './screens/staff-range.webp';
import staffMid from './screens/staff-mid.webp';
import staffMidIncome from './screens/staff-mid-income.webp';
import staffInvoice from './screens/staff-invoice.webp';
import staffBottom from './screens/staff-bottom.webp';
import fmTop from './screens/fm-top.webp';
import fmCreate from './screens/fm-create.webp';
import fmMid from './screens/fm-mid.webp';
import fmAccounts from './screens/fm-accounts.webp';
import fmBottom from './screens/fm-bottom.webp';
import adminTop from './screens/admin-top.webp';
import adminBottom from './screens/admin-bottom.webp';
import adminBank from './screens/admin-bank.webp';
import adminPermissions from './screens/admin-permissions.webp';

// Koordinat CSS 1280 × 720 dari capture/dashboard.js. Gambar memakai data contoh.
export const screen = {
    staffTop: {
        src: staffTop,
        balance: { x: 312, y: 225, w: 548, h: 43 },
        flow: { x: 312, y: 386, w: 548, h: 138 },
        trend: { x: 574, y: 338, w: 70, h: 29 },
        queue: { x: 900, y: 168, w: 348, h: 425 },
    },
    staffTrend: {
        src: staffTrend,
        chart: { x: 312, y: 386, w: 548, h: 171 },
        week: { x: 315, y: 389, w: 77, h: 29 },
    },
    staffWeekly: {
        src: staffWeekly,
        chart: { x: 312, y: 386, w: 548, h: 171 },
    },
    staffAccountOpen: {
        src: staffAccountOpen,
        dialog: { x: 416, y: 94, w: 448, h: 532 },
        account: { x: 437, y: 257, w: 406, h: 71 },
    },
    staffAccount: {
        src: staffAccount,
        balance: { x: 312, y: 225, w: 548, h: 43 },
        filter: { x: 671, y: 189, w: 189, h: 36 },
    },
    staffRangeFirst: {
        src: staffRangeFirst,
        dialog: { x: 416, y: 99, w: 448, h: 522 },
        start: { x: 496, y: 358, w: 53, h: 34 },
    },
    staffRange: {
        src: staffRange,
        dialog: { x: 416, y: 99, w: 448, h: 522 },
        apply: { x: 437, y: 564, w: 406, h: 40 },
    },
    staffMid: {
        src: staffMid,
        category: { x: 312, y: 429, w: 548, h: 33 },
        income: { x: 409, y: 389, w: 92, h: 29 },
    },
    staffMidIncome: {
        src: staffMidIncome,
        category: { x: 312, y: 429, w: 548, h: 33 },
    },
    staffInvoice: {
        src: staffInvoice,
        dialog: { x: 360, y: 0, w: 920, h: 720 },
    },
    staffBottom: {
        src: staffBottom,
        recent: { x: 292, y: 310, w: 588, h: 378 },
        performance: { x: 900, y: 303, w: 348, h: 307 },
    },
    fmTop: {
        src: fmTop,
        create: { x: 1091, y: 101, w: 157, h: 40 },
        queue: { x: 1193, y: 187, w: 32, h: 32 },
        formula: { x: 762, y: 560, w: 98, h: 19 },
    },
    fmCreate: {
        src: fmCreate,
        dialog: { x: 416, y: 153, w: 448, h: 413 },
    },
    fmMid: {
        src: fmMid,
        dialog: { x: 416, y: 156, w: 448, h: 408 },
    },
    fmAccounts: {
        src: fmAccounts,
        dialog: { x: 416, y: 68, w: 448, h: 584 },
        link: { x: 437, y: 595, w: 406, h: 40 },
    },
    fmBottom: {
        src: fmBottom,
        recent: { x: 761, y: 331, w: 98, h: 28 },
        report: { x: 900, y: 625, w: 348, h: 40 },
    },
    adminTop: {
        src: adminTop,
        balance: { x: 312, y: 225, w: 548, h: 43 },
    },
    adminBottom: {
        src: adminBottom,
        performance: { x: 900, y: 303, w: 348, h: 362 },
    },
    adminBank: {
        src: adminBank,
        total: { x: 315, y: 495, w: 175, h: 20 },
    },
    adminPermissions: {
        src: adminPermissions,
        staff: { x: 366, y: 519, w: 113, h: 20 },
        search: { x: 759, y: 327, w: 224, h: 42 },
        permission: { x: 567, y: 512, w: 165, h: 16 },
    },
};
