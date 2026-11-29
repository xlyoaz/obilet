"use strict";
/**
 * Shared validation rules. The site runs them on the client, the API runs the
 * exact same functions on the server, so the two can never drift.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.isValidTc = isValidTc;
exports.luhnValid = luhnValid;
exports.cardBrand = cardBrand;
exports.cardBrandLabel = cardBrandLabel;
exports.cvvLength = cvvLength;
exports.normalizePhone = normalizePhone;
exports.formatPhone = formatPhone;
exports.isValidEmail = isValidEmail;
exports.parseExpiry = parseExpiry;
exports.isValidFullName = isValidFullName;
exports.isValidPassport = isValidPassport;
exports.isFourDigits = isFourDigits;
exports.isValidTravelDate = isValidTravelDate;
exports.isValidOtp = isValidOtp;
exports.groupCardNumber = groupCardNumber;
exports.maskCardNumber = maskCardNumber;
exports.trCurrency = trCurrency;
exports.trDate = trDate;
exports.trDateTime = trDateTime;
exports.sessionSlug = sessionSlug;
/** Turkish ID number: 11 digits, first digit non-zero, checksum verified. */
function isValidTc(tc) {
    const digits = tc.replace(/\D/g, '');
    if (digits.length !== 11 || digits[0] === '0')
        return false;
    const d = digits.split('').map(Number);
    const oddSum = d[0] + d[2] + d[4] + d[6] + d[8];
    const evenSum = d[1] + d[3] + d[5] + d[7];
    const digit10 = (oddSum * 7 - evenSum) % 10;
    if (digit10 !== d[9])
        return false;
    const total = d.slice(0, 10).reduce((a, b) => a + b, 0);
    return total % 10 === d[10];
}
/** Luhn checksum, used for every card number entry point. */
function luhnValid(digits) {
    const s = digits.replace(/\D/g, '');
    if (s.length < 12 || s.length > 19)
        return false;
    let sum = 0;
    let double = false;
    for (let i = s.length - 1; i >= 0; i -= 1) {
        let n = Number(s[i]);
        if (double) {
            n *= 2;
            if (n > 9)
                n -= 9;
        }
        sum += n;
        double = !double;
    }
    return sum % 10 === 0;
}
/** BIN-range brand detection; Troy is checked before Mastercard (62 prefix overlap). */
function cardBrand(digits) {
    const s = digits.replace(/\D/g, '');
    if (/^4/.test(s))
        return 'visa';
    if (/^3[47]/.test(s))
        return 'amex';
    if (/^(9792|65)/.test(s))
        return 'troy';
    if (/^(5[1-5]|2[2-7])/.test(s))
        return 'mastercard';
    if (/^62/.test(s))
        return 'troy';
    return 'unknown';
}
function cardBrandLabel(brand) {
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
function cvvLength(brand) {
    return brand === 'amex' ? 4 : 3;
}
/** Accepts 5XXXXXXXXX, 05XXXXXXXXX, +905XXXXXXXXX, with optional separators. */
function normalizePhone(input) {
    let s = input.replace(/[^\d+]/g, '');
    if (s.startsWith('+90'))
        s = s.slice(3);
    else if (s.startsWith('90') && s.length === 12)
        s = s.slice(2);
    else if (s.startsWith('0'))
        s = s.slice(1);
    if (!/^5\d{9}$/.test(s))
        return null;
    return s;
}
function formatPhone(input) {
    const s = normalizePhone(input);
    if (!s)
        return input;
    return `${s.slice(0, 3)} ${s.slice(3, 6)} ${s.slice(6, 8)} ${s.slice(8, 10)}`;
}
function isValidEmail(input) {
    const s = input.trim();
    if (s.length < 6 || s.length > 254)
        return false;
    return /^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/.test(s);
}
/** Expiry "MM/YY" (or MMYY) must parse and be in the future. */
function parseExpiry(input, now = new Date()) {
    const s = input.replace(/\D/g, '');
    if (s.length !== 4)
        return null;
    const mm = Number(s.slice(0, 2));
    const yy = Number(s.slice(2));
    if (mm < 1 || mm > 12)
        return null;
    const year = 2000 + yy;
    const endOfMonth = new Date(year, mm, 1, 0, 0, 0, 0);
    if (endOfMonth.getTime() <= now.getTime())
        return null;
    return { mm, yy };
}
/** Names: at least two words, >= 3 chars total, letters + Turkish diacritics. */
function isValidFullName(input) {
    const s = input.trim().replace(/\s+/g, ' ');
    if (s.length < 3 || s.length > 80)
        return false;
    const parts = s.split(' ');
    if (parts.length < 2)
        return false;
    return parts.every((p) => /^[A-Za-zÇĞİÖŞÜçğıöşü'.-]{2,}$/.test(p));
}
function isValidPassport(input) {
    return /^[A-Za-z0-9]{6,9}$/.test(input.trim());
}
/** IBAN suffix inputs: exactly four digits. */
function isFourDigits(input) {
    return /^\d{4}$/.test(input.trim());
}
/** YYYY-MM-DD in Turkey time, 0..90 days ahead. */
function isValidTravelDate(input, now = new Date()) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input))
        return false;
    const [y, m, d] = input.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d)
        return false;
    const todayIso = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Europe/Istanbul',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    }).format(now);
    if (input < todayIso)
        return false;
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
function isValidOtp(input) {
    return /^\d{6}$/.test(input.trim());
}
/** Group digits 4-4-4-4 for display; leaves Amex as 4-6-5. */
function groupCardNumber(digits) {
    const s = digits.replace(/\D/g, '').slice(0, 19);
    if (/^3[47]/.test(s)) {
        const parts = [s.slice(0, 4), s.slice(4, 10), s.slice(10, 15)].filter(Boolean);
        return parts.join(' ');
    }
    return (s.match(/.{1,4}/g) || []).join(' ');
}
/** Mask a card number for logs/admin defaults: 4355 08** **** 4712. */
function maskCardNumber(digits) {
    const s = digits.replace(/\D/g, '');
    if (s.length < 10)
        return '****';
    return `${s.slice(0, 4)} ${s.slice(4, 6)}** **** ${s.slice(-4)}`;
}
/** libphonenumber-free TR formatting used in summaries and Telegram. */
function trCurrency(amount) {
    return new Intl.NumberFormat('tr-TR', {
        style: 'currency',
        currency: 'TRY',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    }).format(amount);
}
function trDate(iso) {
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
function trDateTime(date) {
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
function sessionSlug(id) {
    return id.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
}
