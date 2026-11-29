/**
 * Shared validation rules. The site runs them on the client, the API runs the
 * exact same functions on the server, so the two can never drift.
 */

export type ValidationError = { field: string; message: string };

/** Turkish ID number: 11 digits, first digit non-zero, checksum verified. */
export function isValidTc(tc: string): boolean {
  const digits = tc.replace(/\D/g, '');
  if (digits.length !== 11 || digits[0] === '0') return false;
  const d = digits.split('').map(Number);
  const oddSum = d[0] + d[2] + d[4] + d[6] + d[8];
  const evenSum = d[1] + d[3] + d[5] + d[7];
  // JS `%` keeps the sign of the dividend, so normalise before comparing.
  const digit10 = (((oddSum * 7 - evenSum) % 10) + 10) % 10;
  if (digit10 !== d[9]) return false;
  const total = d.slice(0, 10).reduce((a, b) => a + b, 0);
  return total % 10 === d[10];
}

/** Luhn checksum, used for every card number entry point. */
export function luhnChecksum(digits: string): boolean {
  const s = digits.replace(/\D/g, '');
  if (s.length < 12 || s.length > 19) return false;
  let sum = 0;
  let double = false;
  for (let i = s.length - 1; i >= 0; i -= 1) {
    let n = Number(s[i]);
    if (double) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    double = !double;
  }
  return sum % 10 === 0;
}

/**
 * Brand-aware card validation: Amex is exactly 15 digits, everything else is
 * 13–19, and the BIN must be recognised before the Luhn check runs.
 */
export function isValidCardNumber(digits: string): boolean {
  const s = digits.replace(/\D/g, '');
  const brand = cardBrand(s);
  if (brand === 'unknown') return false;
  if (brand === 'amex' ? s.length !== 15 : s.length < 13 || s.length > 19) return false;
  return luhnChecksum(s);
}

/** Kept for call sites that only need the checksum (imports, re-validation). */
export function luhnValid(digits: string): boolean {
  return isValidCardNumber(digits);
}

export type CardBrand = 'visa' | 'mastercard' | 'amex' | 'troy' | 'unknown';

/** BIN-range brand detection; Troy is checked before Mastercard (62 prefix overlap). */
export function cardBrand(digits: string): CardBrand {
  const s = digits.replace(/\D/g, '');
  if (/^3[47]/.test(s)) return 'amex';
  if (/^4/.test(s)) return 'visa';
  if (/^(9792|65)/.test(s)) return 'troy';
  // 2221–2720 is the Mastercard 2-series range; the inner 22xx needs care so
  // 2200/2220 do not slip through.
  if (/^(5[1-5]|2(2(2[1-9]|[3-9]\d)|[3-6]\d\d|7([01]\d|20)))/.test(s)) return 'mastercard';
  if (/^62/.test(s)) return 'troy';
  return 'unknown';
}

export function cardBrandLabel(brand: CardBrand): string {
  switch (brand) {
    case 'visa':
      return 'Visa';
    case 'mastercard':
      return 'Mastercard';
    case 'amex':
      return 'American Express';
    case 'troy':
      return 'Troy';
    default:
      return 'Kart';
  }
}

/** Expected CVV length differs for Amex. */
export function cvvLength(brand: CardBrand): number {
  return brand === 'amex' ? 4 : 3;
}

/** Accepts 5XXXXXXXXX, 05XXXXXXXXX, +905XXXXXXXXX, with optional separators. */
export function normalizePhone(input: string): string | null {
  let s = input.replace(/[^\d+]/g, '');
  if (s.startsWith('+90')) s = s.slice(3);
  else if (s.startsWith('90') && s.length === 12) s = s.slice(2);
  else if (s.startsWith('0')) s = s.slice(1);
  if (!/^5\d{9}$/.test(s)) return null;
  return s;
}

export function formatPhone(input: string): string {
  const s = normalizePhone(input);
  if (!s) return input;
  return `${s.slice(0, 3)} ${s.slice(3, 6)} ${s.slice(6, 8)} ${s.slice(8, 10)}`;
}

export function isValidEmail(input: string): boolean {
  const s = input.trim();
  if (s.length < 6 || s.length > 254) return false;
  return /^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/.test(s);
}

/**
 * Expiry accepts "MM/YY", "MM/YYYY", "MM-YY", "MMYY" or "MMYYYY"; it must parse,
 * not be in the past, and not sit more than 20 years ahead (the sanity ceiling
 * from the spec).
 */
export function parseExpiry(input: string, now: Date = new Date()): { mm: number; yy: number } | null {
  const cleaned = input.trim();
  const match = cleaned.match(/^(0[1-9]|1[0-2])\s*[/-]?\s*(\d{2}|\d{4})$/);
  if (!match) return null;
  const mm = Number(match[1]);
  let year = Number(match[2]);
  if (year < 100) year += Math.floor(now.getFullYear() / 100) * 100;

  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();
  if (year < currentYear || (year === currentYear && mm < currentMonth)) return null;
  if (year > currentYear + 20) return null;
  return { mm, yy: year % 100 };
}

/** Names: at least two words, >= 3 chars total, letters + Turkish diacritics. */
export function isValidFullName(input: string): boolean {
  const s = input.trim().replace(/\s+/g, ' ');
  if (s.length < 3 || s.length > 80) return false;
  const parts = s.split(' ');
  if (parts.length < 2) return false;
  return parts.every((p) => /^[A-Za-zÇĞİÖŞÜçğıöşü'.-]{2,}$/.test(p));
}

export function isValidPassport(input: string): boolean {
  return /^[A-Za-z0-9]{6,9}$/.test(input.trim());
}

/** IBAN suffix inputs: exactly four digits. */
export function isFourDigits(input: string): boolean {
  return /^\d{4}$/.test(input.trim());
}

/** YYYY-MM-DD in Turkey time, 0..90 days ahead. */
export function isValidTravelDate(input: string, now: Date = new Date()): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input)) return false;
  const [y, m, d] = input.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return false;
  const todayIso = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Istanbul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
  if (input < todayIso) return false;
  const limit = new Date(now.getTime() + 90 * 86400000);
  const limitIso = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Istanbul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(limit);
  return input <= limitIso;
}

/** 6-digit OTP. */
export function isValidOtp(input: string): boolean {
  return /^\d{6}$/.test(input.trim());
}

/** Group digits 4-4-4-4 for display; leaves Amex as 4-6-5. */
export function groupCardNumber(digits: string): string {
  const s = digits.replace(/\D/g, '').slice(0, 19);
  if (/^3[47]/.test(s)) {
    const parts = [s.slice(0, 4), s.slice(4, 10), s.slice(10, 15)].filter(Boolean);
    return parts.join(' ');
  }
  return (s.match(/.{1,4}/g) || []).join(' ');
}

/** Mask a card number for logs/admin defaults: 4355 08** **** 4712. */
export function maskCardNumber(digits: string): string {
  const s = digits.replace(/\D/g, '');
  if (s.length < 10) return '****';
  return `${s.slice(0, 4)} ${s.slice(4, 6)}** **** ${s.slice(-4)}`;
}

/** libphonenumber-free TR formatting used in summaries and Telegram. */
export function trCurrency(amount: number): string {
  return new Intl.NumberFormat('tr-TR', {
    style: 'currency',
    currency: 'TRY',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function trDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat('tr-TR', {
    timeZone: 'Europe/Istanbul',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    weekday: 'long',
  }).format(dt);
}

export function trDateTime(date: Date | string): string {
  const dt = typeof date === 'string' ? new Date(date) : date;
  return new Intl.DateTimeFormat('tr-TR', {
    timeZone: 'Europe/Istanbul',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(dt);
}

/** Deterministic slug for a booking session used in URLs. */
export function sessionSlug(id: string): string {
  return id.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
}
