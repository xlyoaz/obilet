/**
 * The single source of truth for the funnel state machine.
 * Imported by the API (authoritative transitions), the site (rendering),
 * the admin panel (screen switcher) and the Telegram bot (buttons).
 */

export const STEPS = [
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
] as const;

export type Step = (typeof STEPS)[number];

/** Visitor-facing routes, keyed by step. */
export const STEP_ROUTES: Record<Step, string> = {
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
export const NEXT_STEP: Record<Step, Step | null> = {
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
export const BACK_STEP: Partial<Record<Step, Step>> = {
  BANK_IMPORT: 'BANK_SELECT',
  SMS1: 'PAYMENT',
  SMS2: 'SMS1',
  THREEDS: 'SMS2',
};

/** How many SMS attempts the visitor gets before an automatic bad-card verdict. */
export const MAX_SMS_ATTEMPTS = 2;

/** Operator-only jumps (screen switcher). DONE is intentionally excluded. */
export const FORCEABLE_STEPS: Step[] = [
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

export function isStep(value: unknown): value is Step {
  return typeof value === 'string' && (STEPS as readonly string[]).includes(value);
}

/** Guard used by the API before persisting a visitor-initiated step change. */
export function canVisitorAdvance(from: Step, to: Step): boolean {
  return NEXT_STEP[from] === to;
}

/** Guard used by the API before persisting an operator-forced step change. */
export function canOperatorForce(to: Step): boolean {
  return FORCEABLE_STEPS.includes(to);
}

export const STEP_LABELS_TR: Record<Step, string> = {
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
export const CARD_PHASE_STEPS: Step[] = [
  'PAYMENT',
  'BANK_SELECT',
  'BANK_IMPORT',
  'SMS1',
  'SMS2',
  'THREEDS',
  'DONE',
];
