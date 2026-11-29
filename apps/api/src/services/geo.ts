import UAParser from 'ua-parser-js';

export interface ClientMeta {
  ip: string;
  device: string;
  browser: string;
  os: string;
  isMobile: boolean;
}

const COUNTRY_NAMES: Record<string, string> = {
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
};

export function parseUa(uaRaw: string): ClientMeta {
  const ua = uaRaw || '';
  const parsed = new UAParser(ua).getResult();
  const deviceType = parsed.device.type;
  const device =
    deviceType === 'mobile'
      ? 'Mobil'
      : deviceType === 'tablet'
        ? 'Tablet'
        : deviceType === 'smarttv'
          ? 'TV'
          : deviceType === 'console'
            ? 'Konsol'
            : 'Masaüstü';
  const browserName = parsed.browser.name || 'Bilinmeyen tarayıcı';
  const osName = parsed.os.name ? `${parsed.os.name}${parsed.os.version ? ' ' + parsed.os.version.split('.')[0] : ''}` : 'Bilinmeyen OS';
  return {
    ip: '',
    device,
    browser: browserName,
    os: osName,
    isMobile: deviceType === 'mobile' || deviceType === 'tablet',
  };
}

export interface GeoInfo {
  country: string;
  countryCode: string;
  city: string;
  label: string;
  flag: string;
}

/**
 * Geo is derived locally (no third-party lookup on the hot path): the proxy /
 * Nginx layer forwards CF-IPCountry and a city header when available, otherwise
 * we infer "Yerel ağ" for private ranges and "Bilinmiyor" for unknown publics.
 */
export function resolveGeo(headers: Record<string, string | string[] | undefined>, ip: string): GeoInfo {
  const pick = (name: string): string | null => {
    const raw = headers[name];
    if (!raw) return null;
    const v = Array.isArray(raw) ? raw[0] : raw;
    return v ? v.trim() : null;
  };

  const countryCode = (pick('cf-ipcountry') || pick('x-country-code') || '').toUpperCase();
  const city = pick('cf-ipcity') || pick('x-city') || '';
  const privateIp = /^(10\.|127\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|::1|fc|fd)/i.test(ip);

  if (privateIp) {
    return { country: 'Türkiye', countryCode: 'TR', city: city || 'Yerel ağ', label: city ? `${city}, Türkiye` : 'Yerel ağ', flag: '🇹🇷' };
  }
  if (countryCode && COUNTRY_NAMES[countryCode]) {
    const country = COUNTRY_NAMES[countryCode];
    return {
      country,
      countryCode,
      city: city || '—',
      label: city ? `${city}, ${country}` : country,
      flag: flagEmoji(countryCode),
    };
  }
  if (countryCode) {
    return { country: countryCode, countryCode, city: city || '—', label: city ? `${city}, ${countryCode}` : countryCode, flag: flagEmoji(countryCode) };
  }
  return { country: 'Bilinmiyor', countryCode: '--', city: '—', label: 'Bilinmiyor', flag: '🏳️' };
}

export function flagEmoji(code: string): string {
  if (!/^[A-Za-z]{2}$/.test(code)) return '🏳️';
  const base = 0x1f1e6;
  const chars = code.toUpperCase().split('').map((c) => String.fromCodePoint(base + (c.charCodeAt(0) - 65)));
  return chars.join('');
}

export function clientIp(req: {
  headers: Record<string, string | string[] | undefined>;
  socket?: { remoteAddress?: string };
  ip?: string;
}): string {
  const header = (name: string): string | null => {
    const raw = req.headers[name];
    if (!raw) return null;
    const v = Array.isArray(raw) ? raw[0] : raw;
    return v ? v.split(',')[0].trim() : null;
  };
  const candidate =
    header('cf-connecting-ip') ||
    header('x-real-ip') ||
    header('x-forwarded-for') ||
    req.ip ||
    req.socket?.remoteAddress ||
    '0.0.0.0';
  return candidate.replace(/^::ffff:/, '');
}

export function maskIp(ip: string): string {
  if (ip.includes(':')) {
    const parts = ip.split(':');
    return `${parts.slice(0, 3).join(':')}:••••`;
  }
  const p = ip.split('.');
  if (p.length !== 4) return ip;
  return `${p[0]}.${p[1]}.***.***`;
}
