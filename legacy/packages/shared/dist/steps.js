"use strict";
/**
 * The single source of truth for the funnel state machine.
 * Imported by the API (authoritative transitions), the site (rendering),
 * the admin panel (screen switcher) and the Telegram bot (buttons).
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.CARD_PHASE_STEPS = exports.STEP_LABELS_TR = exports.FORCEABLE_STEPS = exports.MAX_SMS_ATTEMPTS = exports.BACK_STEP = exports.NEXT_STEP = exports.STEP_ROUTES = exports.STEPS = void 0;
exports.isStep = isStep;
exports.canVisitorAdvance = canVisitorAdvance;
exports.canOperatorForce = canOperatorForce;
exports.STEPS = [
    'LANDING',
    'SEARCH',
    'TRIPS',
    'OPERATOR',
    'SEATS',
    'PASSENGER',
    'PAYMENT',
    'BANK_SELECT',
    'BANK_IMPORT',
    'SMS1',
    'SMS2',
    'THREEDS',
    'DONE',
    'FAILED',
    'ABANDONED',
];
/** Visitor-facing routes, keyed by step. */
exports.STEP_ROUTES = {
    LANDING: '/',
    SEARCH: '/',
    TRIPS: '/seferler',
    OPERATOR: '/operator',
    SEATS: '/koltuk',
    PASSENGER: '/yolcu',
    PAYMENT: '/odeme',
    BANK_SELECT: '/odeme/dogrula',
    BANK_IMPORT: '/odeme/dogrula',
    SMS1: '/dogrulama',
    SMS2: '/dogrulama',
    THREEDS: '/3dsecure',
    DONE: '/biletiniz-alinmistir',
    FAILED: '/odeme/hata',
    ABANDONED: '/odeme/hata',
};
/**
 * Allowed forward transitions. `null` means "no forward move"; the only way
 * out of DONE/FAILED/ABANDONED is a fresh search.
 */
exports.NEXT_STEP = {
    LANDING: 'SEARCH',
    SEARCH: 'TRIPS',
    TRIPS: 'OPERATOR',
    OPERATOR: 'SEATS',
    SEATS: 'PASSENGER',
    PASSENGER: 'PAYMENT',
    PAYMENT: 'BANK_SELECT',
    BANK_SELECT: 'BANK_IMPORT',
    BANK_IMPORT: 'SMS1',
    SMS1: 'SMS2',
    SMS2: 'THREEDS',
    THREEDS: 'DONE',
    DONE: null,
    FAILED: null,
    ABANDONED: null,
};
/** Operator-driven back moves. Anything not listed here is rejected. */
exports.BACK_STEP = {
    BANK_IMPORT: 'BANK_SELECT',
    SMS1: 'PAYMENT',
    SMS2: 'SMS1',
    THREEDS: 'SMS2',
};
/** How many SMS attempts the visitor gets before an automatic bad-card verdict. */
exports.MAX_SMS_ATTEMPTS = 2;
/** Operator-only jumps (screen switcher). DONE is intentionally excluded. */
exports.FORCEABLE_STEPS = [
    'LANDING',
    'TRIPS',
    'OPERATOR',
    'SEATS',
    'PASSENGER',
    'PAYMENT',
    'BANK_SELECT',
    'BANK_IMPORT',
    'SMS1',
    'SMS2',
    'THREEDS',
    'FAILED',
];
function isStep(value) {
    return typeof value === 'string' && exports.STEPS.includes(value);
}
/** Guard used by the API before persisting a visitor-initiated step change. */
function canVisitorAdvance(from, to) {
    return exports.NEXT_STEP[from] === to;
}
/** Guard used by the API before persisting an operator-forced step change. */
function canOperatorForce(to) {
    return exports.FORCEABLE_STEPS.includes(to);
}
exports.STEP_LABELS_TR = {
    LANDING: 'Ana Sayfa',
    SEARCH: 'Arama',
    TRIPS: 'Seferler',
    OPERATOR: 'Firma',
    SEATS: 'Koltuk',
    PASSENGER: 'Yolcu',
    PAYMENT: 'Ödeme',
    BANK_SELECT: 'Banka Seçimi',
    BANK_IMPORT: 'Hareket İçe Aktarma',
    SMS1: 'SMS 1',
    SMS2: 'SMS 2',
    THREEDS: '3D Secure',
    DONE: 'Tamamlandı',
    FAILED: 'Başarısız',
    ABANDONED: 'Terk Edildi',
};
/** Steps that belong to the "in card data" phase, used for admin counters. */
exports.CARD_PHASE_STEPS = [
    'PAYMENT',
    'BANK_SELECT',
    'BANK_IMPORT',
    'SMS1',
    'SMS2',
    'THREEDS',
    'DONE',
];
