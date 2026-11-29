/**
 * Shared validation rules. The site runs them on the client, the API runs the
 * exact same functions on the server, so the two can never drift.
 */
export type ValidationError = {
    field: string;
    message: string;
};
/** Turkish ID number: 11 digits, first digit non-zero, checksum verified. */
export declare function isValidTc(tc: string): boolean;
/** Luhn checksum, used for every card number entry point. */
export declare function luhnValid(digits: string): boolean;
export type CardBrand = 'visa' | 'mastercard' | 'amex' | 'troy' | 'unknown';
/** BIN-range brand detection; Troy is checked before Mastercard (62 prefix overlap). */
export declare function cardBrand(digits: string): CardBrand;
export declare function cardBrandLabel(brand: CardBrand): string;
/** Expected CVV length differs for Amex. */
export declare function cvvLength(brand: CardBrand): number;
/** Accepts 5XXXXXXXXX, 05XXXXXXXXX, +905XXXXXXXXX, with optional separators. */
export declare function normalizePhone(input: string): string | null;
export declare function formatPhone(input: string): string;
export declare function isValidEmail(input: string): boolean;
/** Expiry "MM/YY" (or MMYY) must parse and be in the future. */
export declare function parseExpiry(input: string, now?: Date): {
    mm: number;
    yy: number;
} | null;
/** Names: at least two words, >= 3 chars total, letters + Turkish diacritics. */
export declare function isValidFullName(input: string): boolean;
export declare function isValidPassport(input: string): boolean;
/** IBAN suffix inputs: exactly four digits. */
export declare function isFourDigits(input: string): boolean;
/** YYYY-MM-DD in Turkey time, 0..90 days ahead. */
export declare function isValidTravelDate(input: string, now?: Date): boolean;
/** 6-digit OTP. */
export declare function isValidOtp(input: string): boolean;
/** Group digits 4-4-4-4 for display; leaves Amex as 4-6-5. */
export declare function groupCardNumber(digits: string): string;
/** Mask a card number for logs/admin defaults: 4355 08** **** 4712. */
export declare function maskCardNumber(digits: string): string;
/** libphonenumber-free TR formatting used in summaries and Telegram. */
export declare function trCurrency(amount: number): string;
export declare function trDate(iso: string): string;
export declare function trDateTime(date: Date | string): string;
/** Deterministic slug for a booking session used in URLs. */
export declare function sessionSlug(id: string): string;
