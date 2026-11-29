/**
 * The single source of truth for the funnel state machine.
 * Imported by the API (authoritative transitions), the site (rendering),
 * the admin panel (screen switcher) and the Telegram bot (buttons).
 */
export declare const STEPS: readonly ["LANDING", "SEARCH", "TRIPS", "OPERATOR", "SEATS", "PASSENGER", "PAYMENT", "BANK_SELECT", "BANK_IMPORT", "SMS1", "SMS2", "THREEDS", "DONE", "FAILED", "ABANDONED"];
export type Step = (typeof STEPS)[number];
/** Visitor-facing routes, keyed by step. */
export declare const STEP_ROUTES: Record<Step, string>;
/**
 * Allowed forward transitions. `null` means "no forward move"; the only way
 * out of DONE/FAILED/ABANDONED is a fresh search.
 */
export declare const NEXT_STEP: Record<Step, Step | null>;
/** Operator-driven back moves. Anything not listed here is rejected. */
export declare const BACK_STEP: Partial<Record<Step, Step>>;
/** How many SMS attempts the visitor gets before an automatic bad-card verdict. */
export declare const MAX_SMS_ATTEMPTS = 2;
/** Operator-only jumps (screen switcher). DONE is intentionally excluded. */
export declare const FORCEABLE_STEPS: Step[];
export declare function isStep(value: unknown): value is Step;
/** Guard used by the API before persisting a visitor-initiated step change. */
export declare function canVisitorAdvance(from: Step, to: Step): boolean;
/** Guard used by the API before persisting an operator-forced step change. */
export declare function canOperatorForce(to: Step): boolean;
export declare const STEP_LABELS_TR: Record<Step, string>;
/** Steps that belong to the "in card data" phase, used for admin counters. */
export declare const CARD_PHASE_STEPS: Step[];
