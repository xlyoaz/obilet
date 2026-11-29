import UAParser from 'ua-parser-js';

/** UA parsing + geo derivation, shared by route handlers and the seed. */

export interface ParsedUa {
  device: string;
  browser: string;
  os: string;
}

export function parseUa(uaRaw: string): ParsedUa {
  const parsed = new UAParser(uaRaw || '').getResult();
  const type = parsed.device.type;
  const device =
    type === 'mobile' ? 'Mobil' : type === 'tablet' ? 'Tablet' : type === 'smarttv' ? 'TV' : 'Masaüstü';
  return {
    device,
    browser: parsed.browser.name || 'Bilinmeyen tarayıcı',
    os: parsed.os.name ? `${parsed.os.name}${parsed.os.version ? ' ' + parsed.os.version.split('.')[0] : ''}` : 'Bilinmeyen',
  };
}

const COUNTRIES: Record<string, string> = {
  TR: 'Türkiye',
  DE: 'Almanya',
  NL: 'Hollanda',
  FR: 'Fransa',
  GB: 'Birleşik Krallık',
  US: 'Amerika Birleşik Devletleri',
  AZ: 'Azerbaycan',
  CY: 'Kıbrıs',
  BG: 'Bulgaristan',
  GR: 'Yunanistan',
  RU: 'Rusya',
  SA: 'Suudi Arabistan',
  AE: 'Birleşik Arap Emirlikleri',
  IQ: 'Irak',
  IR: 'İran',
  SY: 'Suriye',
  AT: 'Avusturya',
  CH: 'İsviçre',
  BE: 'Belçika',
  SE: 'İsveç',
  DK: 'Danimarka',
  NO: 'Norveç',
  IT: 'İtalya',
  ES: 'İspanya',
  PL: 'Polonya',
  UA: 'Ukrayna',
  GE: 'Gürcistan',
};

export interface GeoInfo {
  country: string;
  countryCode: string;
  city: string;
  label: string;
}

export function resolveGeo(headers: Headers, ip: string): GeoInfo {
  const countryCode = (headers.get('x-vercel-ip-country') || headers.get('cf-ipcountry') || '').toUpperCase();
  const rawCity = headers.get('x-vercel-ip-city') || headers.get('cf-ipcity') || '';
  const city = rawCity ? decodeURIComponent(rawCity.replace(/\+/g, ' ')) : '';
  const privateIp = /^(10\.|127\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|::1|fc|fd)/i.test(ip);

  if (privateIp) {
    return { country: 'Türkiye', countryCode: 'TR', city: city || 'Yerel ağ', label: city || 'Yerel ağ' };
  }
  if (countryCode && COUNTRIES[countryCode]) {
    const country = COUNTRIES[countryCode];
    return { country, countryCode, city: city || '—', label: city ? `${city}, ${country}` : country };
  }
  if (countryCode) {
    return { country: countryCode, countryCode, city: city || '—', label: city ? `${city}, ${countryCode}` : countryCode };
  }
  return { country: 'Bilinmiyor', countryCode: '--', city: '—', label: 'Bilinmiyor' };
}

export function clientIp(headers: Headers): string {
  const forwarded = headers.get('x-vercel-forwarded-for') || headers.get('x-forwarded-for');
  const candidate =
    headers.get('cf-connecting-ip') ||
    headers.get('x-real-ip') ||
    (forwarded ? forwarded.split(',')[0].trim() : '') ||
    '0.0.0.0';
  return candidate.replace(/^::ffff:/, '');
}

export function flagEmoji(code: string | null): string {
  if (!code || !/^[A-Za-z]{2}$/.test(code)) return '🏳️';
  const base = 0x1f1e6;
  return code
    .toUpperCase()
    .split('')
    .map((c) => String.fromCodePoint(base + (c.charCodeAt(0) - 65)))
    .join('');
}

export function maskIp(ip: string): string {
  if (ip.includes(':')) return `${ip.split(':').slice(0, 3).join(':')}:••••`;
  const parts = ip.split('.');
  return parts.length === 4 ? `${parts[0]}.${parts[1]}.***.***` : ip;
}
