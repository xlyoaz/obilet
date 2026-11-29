/**
 * 81 Turkish provinces with the obilet location ids used by the ZIP. The
 * `id` values mirror the original `data-currentLocationId` attributes so a
 * live upstream search keeps working unchanged.
 */
export interface Province {
  id: string;
  name: string;
  plate: number;
  region: string;
  aliases: string[];
}

export const PROVINCES: Province[] = [
  { id: '348', name: 'Adana', plate: 1, region: 'Akdeniz', aliases: ['adana'] },
  { id: '349', name: 'İstanbul Avrupa', plate: 34, region: 'Marmara', aliases: ['istanbul', 'istanbul avrupa', 'avrupa'] },
  { id: '350', name: 'İstanbul Anadolu', plate: 34, region: 'Marmara', aliases: ['istanbul', 'istanbul anadolu', 'anadolu'] },
  { id: '356', name: 'Ankara', plate: 6, region: 'İç Anadolu', aliases: ['ankara'] },
  { id: '383', name: 'İzmir', plate: 35, region: 'Ege', aliases: ['izmir', 'smyrna'] },
  { id: '366', name: 'Bursa', plate: 16, region: 'Marmara', aliases: ['bursa'] },
  { id: '357', name: 'Antalya', plate: 7, region: 'Akdeniz', aliases: ['antalya'] },
  { id: '376', name: 'Eskişehir', plate: 26, region: 'İç Anadolu', aliases: ['eskisehir'] },
  { id: '389', name: 'Konya', plate: 42, region: 'İç Anadolu', aliases: ['konya'] },
  { id: '382', name: 'Mersin', plate: 33, region: 'Akdeniz', aliases: ['mersin', 'icel'] },
  { id: '351', name: 'Kayseri', plate: 38, region: 'İç Anadolu', aliases: ['kayseri'] },
  { id: '352', name: 'Samsun', plate: 55, region: 'Karadeniz', aliases: ['samsun'] },
  { id: '353', name: 'Trabzon', plate: 61, region: 'Karadeniz', aliases: ['trabzon'] },
  { id: '354', name: 'Diyarbakır', plate: 21, region: 'Güneydoğu', aliases: ['diyarbakir'] },
  { id: '355', name: 'Gaziantep', plate: 27, region: 'Güneydoğu', aliases: ['gaziantep', 'antep'] },
  { id: '358', name: 'Kocaeli', plate: 41, region: 'Marmara', aliases: ['kocaeli', 'izmit'] },
  { id: '359', name: 'Sakarya', plate: 54, region: 'Marmara', aliases: ['sakarya', 'adapazari'] },
  { id: '360', name: 'Balıkesir', plate: 10, region: 'Marmara', aliases: ['balikesir'] },
  { id: '361', name: 'Manisa', plate: 45, region: 'Ege', aliases: ['manisa'] },
  { id: '362', name: 'Aydın', plate: 9, region: 'Ege', aliases: ['aydin'] },
  { id: '363', name: 'Muğla', plate: 48, region: 'Ege', aliases: ['mugla', 'bodrum', 'marmaris', 'fethiye'] },
  { id: '364', name: 'Denizli', plate: 20, region: 'Ege', aliases: ['denizli', 'pamukkale'] },
  { id: '365', name: 'Tekirdağ', plate: 59, region: 'Marmara', aliases: ['tekirdag'] },
  { id: '367', name: 'Bolu', plate: 14, region: 'Karadeniz', aliases: ['bolu'] },
  { id: '368', name: 'Düzce', plate: 81, region: 'Karadeniz', aliases: ['duzce'] },
  { id: '369', name: 'Zonguldak', plate: 67, region: 'Karadeniz', aliases: ['zonguldak'] },
  { id: '370', name: 'Çanakkale', plate: 17, region: 'Marmara', aliases: ['canakkale'] },
  { id: '371', name: 'Edirne', plate: 22, region: 'Marmara', aliases: ['edirne'] },
  { id: '372', name: 'Kırklareli', plate: 39, region: 'Marmara', aliases: ['kirklareli'] },
  { id: '373', name: 'Afyonkarahisar', plate: 3, region: 'Ege', aliases: ['afyon', 'afyonkarahisar'] },
  { id: '374', name: 'Isparta', plate: 32, region: 'Akdeniz', aliases: ['isparta'] },
  { id: '375', name: 'Burdur', plate: 15, region: 'Akdeniz', aliases: ['burdur'] },
  { id: '377', name: 'Kütahya', plate: 43, region: 'Ege', aliases: ['kutahya'] },
  { id: '378', name: 'Uşak', plate: 64, region: 'Ege', aliases: ['usak'] },
  { id: '379', name: 'Ordu', plate: 52, region: 'Karadeniz', aliases: ['ordu'] },
  { id: '380', name: 'Giresun', plate: 28, region: 'Karadeniz', aliases: ['giresun'] },
  { id: '381', name: 'Rize', plate: 53, region: 'Karadeniz', aliases: ['rize'] },
  { id: '384', name: 'Erzurum', plate: 25, region: 'Doğu Anadolu', aliases: ['erzurum'] },
  { id: '385', name: 'Van', plate: 65, region: 'Doğu Anadolu', aliases: ['van'] },
  { id: '386', name: 'Şanlıurfa', plate: 63, region: 'Güneydoğu', aliases: ['sanliurfa', 'urfa'] },
  { id: '390', name: 'Adıyaman', plate: 2, region: 'Güneydoğu', aliases: ['adiyaman'] },
  { id: '391', name: 'Ağrı', plate: 4, region: 'Doğu Anadolu', aliases: ['agri'] },
  { id: '392', name: 'Aksaray', plate: 68, region: 'İç Anadolu', aliases: ['aksaray'] },
  { id: '393', name: 'Amasya', plate: 5, region: 'Karadeniz', aliases: ['amasya'] },
  { id: '394', name: 'Ardahan', plate: 75, region: 'Doğu Anadolu', aliases: ['ardahan'] },
  { id: '395', name: 'Artvin', plate: 8, region: 'Karadeniz', aliases: ['artvin'] },
  { id: '396', name: 'Bartın', plate: 74, region: 'Karadeniz', aliases: ['bartin'] },
  { id: '397', name: 'Batman', plate: 72, region: 'Güneydoğu', aliases: ['batman'] },
  { id: '398', name: 'Bayburt', plate: 69, region: 'Karadeniz', aliases: ['bayburt'] },
  { id: '399', name: 'Bilecik', plate: 11, region: 'Marmara', aliases: ['bilecik'] },
  { id: '400', name: 'Bingöl', plate: 12, region: 'Doğu Anadolu', aliases: ['bingol'] },
  { id: '401', name: 'Bitlis', plate: 13, region: 'Doğu Anadolu', aliases: ['bitlis'] },
  { id: '402', name: 'Çankırı', plate: 18, region: 'İç Anadolu', aliases: ['cankiri'] },
  { id: '403', name: 'Çorum', plate: 19, region: 'Karadeniz', aliases: ['corum'] },
  { id: '404', name: 'Elazığ', plate: 23, region: 'Doğu Anadolu', aliases: ['elazig'] },
  { id: '405', name: 'Erzincan', plate: 24, region: 'Doğu Anadolu', aliases: ['erzincan'] },
  { id: '406', name: 'Gümüşhane', plate: 29, region: 'Karadeniz', aliases: ['gumushane'] },
  { id: '407', name: 'Hakkari', plate: 30, region: 'Doğu Anadolu', aliases: ['hakkari'] },
  { id: '408', name: 'Hatay', plate: 31, region: 'Akdeniz', aliases: ['hatay', 'antakya', 'iskenderun'] },
  { id: '409', name: 'Iğdır', plate: 76, region: 'Doğu Anadolu', aliases: ['igdir'] },
  { id: '410', name: 'Kahramanmaraş', plate: 46, region: 'Akdeniz', aliases: ['kahramanmaras', 'maras'] },
  { id: '411', name: 'Karabük', plate: 78, region: 'Karadeniz', aliases: ['karabuk'] },
  { id: '412', name: 'Karaman', plate: 70, region: 'İç Anadolu', aliases: ['karaman'] },
  { id: '413', name: 'Kars', plate: 36, region: 'Doğu Anadolu', aliases: ['kars'] },
  { id: '414', name: 'Kastamonu', plate: 37, region: 'Karadeniz', aliases: ['kastamonu'] },
  { id: '415', name: 'Kırıkkale', plate: 71, region: 'İç Anadolu', aliases: ['kirikkale'] },
  { id: '416', name: 'Kırşehir', plate: 40, region: 'İç Anadolu', aliases: ['kirsehir'] },
  { id: '417', name: 'Kilis', plate: 79, region: 'Güneydoğu', aliases: ['kilis'] },
  { id: '418', name: 'Malatya', plate: 44, region: 'Doğu Anadolu', aliases: ['malatya'] },
  { id: '419', name: 'Mardin', plate: 47, region: 'Güneydoğu', aliases: ['mardin'] },
  { id: '420', name: 'Muş', plate: 49, region: 'Doğu Anadolu', aliases: ['mus'] },
  { id: '421', name: 'Nevşehir', plate: 50, region: 'İç Anadolu', aliases: ['nevsehir', 'kapadokya'] },
  { id: '422', name: 'Niğde', plate: 51, region: 'İç Anadolu', aliases: ['nigde'] },
  { id: '423', name: 'Osmaniye', plate: 80, region: 'Akdeniz', aliases: ['osmaniye'] },
  { id: '424', name: 'Siirt', plate: 56, region: 'Güneydoğu', aliases: ['siirt'] },
  { id: '425', name: 'Sinop', plate: 57, region: 'Karadeniz', aliases: ['sinop'] },
  { id: '426', name: 'Sivas', plate: 58, region: 'İç Anadolu', aliases: ['sivas'] },
  { id: '427', name: 'Şırnak', plate: 73, region: 'Güneydoğu', aliases: ['sirnak'] },
  { id: '428', name: 'Tokat', plate: 60, region: 'Karadeniz', aliases: ['tokat'] },
  { id: '429', name: 'Tunceli', plate: 62, region: 'Doğu Anadolu', aliases: ['tunceli', 'dersim'] },
  { id: '430', name: 'Yalova', plate: 77, region: 'Marmara', aliases: ['yalova'] },
  { id: '431', name: 'Yozgat', plate: 66, region: 'İç Anadolu', aliases: ['yozgat'] },
];

/** Lowercase, Turkish-diacritic-insensitive key used by fuzzy matching. */
export function normalizeTr(input: string): string {
  return input
    .toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i')
    .replace(/ş/g, 's')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/â/g, 'a')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface CityMatch {
  province: Province;
  score: number;
}

/**
 * Ranked fuzzy match: exact → prefix → alias → substring → Levenshtein.
 * Deterministic, so the same query always produces the same list order.
 */
export function searchProvinces(query: string, limit = 8): CityMatch[] {
  const q = normalizeTr(query);
  if (!q) return [];
  const scored: CityMatch[] = [];

  for (const province of PROVINCES) {
    const name = normalizeTr(province.name);
    let score = 0;

    if (name === q) score = 1000;
    else if (name.startsWith(q)) score = 800 - (name.length - q.length);
    else if (province.aliases.some((a) => a === q)) score = 760;
    else if (province.aliases.some((a) => a.startsWith(q))) score = 700;
    else if (name.includes(q)) score = 480 - name.indexOf(q);
    else if (province.aliases.some((a) => a.includes(q))) score = 420;
    else {
      const distance = levenshtein(q, name);
      const tolerance = q.length <= 4 ? 1 : q.length <= 7 ? 2 : 3;
      if (distance <= tolerance) score = 300 - distance * 40;
    }

    if (score > 0) scored.push({ province, score });
  }

  return scored.sort((a, b) => b.score - a.score || a.province.name.localeCompare(b.province.name, 'tr')).slice(0, limit);
}

export function findProvinceById(id: string): Province | undefined {
  return PROVINCES.find((p) => p.id === id);
}

export function findProvinceByName(name: string): Province | undefined {
  const q = normalizeTr(name);
  return PROVINCES.find((p) => normalizeTr(p.name) === q) ?? PROVINCES.find((p) => p.aliases.includes(q));
}

/** Classic edit distance with an early-exit band; enough for 81 records. */
function levenshtein(a: string, b: string): number {
  const rows = a.length + 1;
  const cols = b.length + 1;
  const prev = new Array<number>(cols);
  const curr = new Array<number>(cols);
  for (let j = 0; j < cols; j += 1) prev[j] = j;
  for (let i = 1; i < rows; i += 1) {
    curr[0] = i;
    for (let j = 1; j < cols; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j < cols; j += 1) prev[j] = curr[j];
  }
  return prev[cols - 1];
}

const RECENT_KEY = 'obilet_recent_searches';

export interface RecentSearch {
  originId: string;
  originName: string;
  destinationId: string;
  destinationName: string;
  date: string;
  passengers: number;
  at: number;
}

export function readRecentSearches(): RecentSearch[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(RECENT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as RecentSearch[];
    return Array.isArray(parsed) ? parsed.slice(0, 3) : [];
  } catch {
    return [];
  }
}

export function pushRecentSearch(entry: Omit<RecentSearch, 'at'>): void {
  if (typeof window === 'undefined') return;
  try {
    const existing = readRecentSearches().filter(
      (r) => !(r.originId === entry.originId && r.destinationId === entry.destinationId),
    );
    const next: RecentSearch[] = [{ ...entry, at: Date.now() }, ...existing].slice(0, 3);
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    /* storage can be unavailable in private mode */
  }
}
