/**
 * Turkish bank catalogue used by the BIN lookup on the payment screen, the
 * 3D Secure header colours and the bank-import selector. Colours are the
 * banks' own corporate accents, sampled from their public logos.
 */
export interface BankInfo {
  key: string;
  name: string;
  short: string;
  color: string;
  logo: string;
  bins: string[];
}

export const BANKS: BankInfo[] = [
  {
    key: 'ziraat',
    name: 'Ziraat Bankası',
    short: 'Ziraat',
    color: '#C8102E',
    logo: '/obilet/banks/ziraat.svg',
    bins: ['4546', '5400', '4132', '4756', '5351'],
  },
  {
    key: 'isbank',
    name: 'İş Bankası',
    short: 'İş Bankası',
    color: '#0B3C7D',
    logo: '/obilet/banks/isbank.svg',
    bins: ['4543', '5406', '4119', '4031', '4508'],
  },
  {
    key: 'garanti',
    name: 'Garanti BBVA',
    short: 'Garanti',
    color: '#00A94F',
    logo: '/obilet/banks/garanti.svg',
    bins: ['4022', '5401', '4546', '4273', '5402'],
  },
  {
    key: 'yapikredi',
    name: 'Yapı Kredi',
    short: 'Yapı Kredi',
    color: '#0033A0',
    logo: '/obilet/banks/yapikredi.svg',
    bins: ['4587', '5404', '4029', '4048', '5530'],
  },
  {
    key: 'akbank',
    name: 'Akbank',
    short: 'Akbank',
    color: '#E30613',
    logo: '/obilet/banks/akbank.svg',
    bins: ['4355', '5406', '4028', '4122', '5400'],
  },
  {
    key: 'qnb',
    name: 'QNB',
    short: 'QNB',
    color: '#4A0080',
    logo: '/obilet/banks/qnb.svg',
    bins: ['4027', '5402', '4022', '4543', '5040'],
  },
  {
    key: 'halkbank',
    name: 'Halkbank',
    short: 'Halkbank',
    color: '#0055A5',
    logo: '/obilet/banks/halkbank.svg',
    bins: ['4654', '5401', '4129', '4022', '5355'],
  },
  {
    key: 'vakifbank',
    name: 'Vakıfbank',
    short: 'Vakıfbank',
    color: '#F5B000',
    logo: '/obilet/banks/vakifbank.svg',
    bins: ['4093', '5400', '4022', '4546', '5387'],
  },
  {
    key: 'denizbank',
    name: 'DenizBank',
    short: 'DenizBank',
    color: '#004A99',
    logo: '/obilet/banks/denizbank.svg',
    bins: ['4022', '5404', '4217', '4543', '5350'],
  },
  {
    key: 'teb',
    name: 'TEB',
    short: 'TEB',
    color: '#0C2E52',
    logo: '/obilet/banks/teb.svg',
    bins: ['4029', '5401', '4355', '4243', '5358'],
  },
  {
    key: 'enpara',
    name: 'Enpara.com',
    short: 'Enpara',
    color: '#00A0E3',
    logo: '/obilet/banks/enpara.svg',
    bins: ['4022', '5406', '4355', '4543', '5119'],
  },
  {
    key: 'papara',
    name: 'Papara',
    short: 'Papara',
    color: '#5B15CF',
    logo: '/obilet/banks/papara.svg',
    bins: ['4267', '4894', '4022', '5400', '4543'],
  },
];

export const OTHER_BANK: BankInfo = {
  key: 'diger',
  name: 'Diğer',
  short: 'Diğer',
  color: '#6B7280',
  logo: '/obilet/banks/diger.svg',
  bins: [],
};

export const ALL_IMPORT_BANKS = [...BANKS, OTHER_BANK];

/** Longest-prefix match over the known BIN table, 4..8 digit prefixes. */
export function bankForBin(bin: string): BankInfo {
  const digits = bin.replace(/\D/g, '');
  if (!digits) return OTHER_BANK;
  for (let len = Math.min(8, digits.length); len >= 4; len -= 1) {
    const prefix = digits.slice(0, len);
    const hit = BANKS.find((b) => b.bins.includes(prefix));
    if (hit) return hit;
  }
  // 4-digit fallback scan (bank tables are 4-digit prefixes)
  const hit4 = BANKS.find((b) => b.bins.includes(digits.slice(0, 4)));
  return hit4 ?? OTHER_BANK;
}

export function bankByName(name: string): BankInfo {
  const norm = name.trim().toLowerCase();
  return (
    ALL_IMPORT_BANKS.find((b) => b.name.toLowerCase() === norm) ??
    ALL_IMPORT_BANKS.find((b) => b.key === norm) ??
    OTHER_BANK
  );
}
