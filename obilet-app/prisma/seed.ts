import { PrismaClient, type Prisma } from '@prisma/client';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';

const prisma = new PrismaClient();

/** Deterministic PRNG so every `docker compose up` seeds identical demo data. */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function next() {
    a += 0x6d2b79f5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rand = mulberry32(20261128);

const CITIES: Array<{ id: string; name: string; plate: number; region: string }> = [
  { id: '349', name: 'İstanbul Avrupa', plate: 34, region: 'Marmara' },
  { id: '350', name: 'İstanbul Anadolu', plate: 34, region: 'Marmara' },
  { id: '356', name: 'Ankara', plate: 6, region: 'İç Anadolu' },
  { id: '383', name: 'İzmir', plate: 35, region: 'Ege' },
  { id: '348', name: 'Adana', plate: 1, region: 'Akdeniz' },
  { id: '366', name: 'Bursa', plate: 16, region: 'Marmara' },
  { id: '357', name: 'Antalya', plate: 7, region: 'Akdeniz' },
  { id: '376', name: 'Eskişehir', plate: 26, region: 'İç Anadolu' },
  { id: '389', name: 'Konya', plate: 42, region: 'İç Anadolu' },
  { id: '382', name: 'Mersin', plate: 33, region: 'Akdeniz' },
  { id: '351', name: 'Kayseri', plate: 38, region: 'İç Anadolu' },
  { id: '352', name: 'Samsun', plate: 55, region: 'Karadeniz' },
  { id: '353', name: 'Trabzon', plate: 61, region: 'Karadeniz' },
  { id: '354', name: 'Diyarbakır', plate: 21, region: 'Güneydoğu' },
  { id: '355', name: 'Gaziantep', plate: 27, region: 'Güneydoğu' },
  { id: '358', name: 'Kocaeli', plate: 41, region: 'Marmara' },
  { id: '359', name: 'Sakarya', plate: 54, region: 'Marmara' },
  { id: '360', name: 'Balıkesir', plate: 10, region: 'Marmara' },
  { id: '361', name: 'Manisa', plate: 45, region: 'Ege' },
  { id: '362', name: 'Aydın', plate: 9, region: 'Ege' },
  { id: '363', name: 'Muğla', plate: 48, region: 'Ege' },
  { id: '364', name: 'Denizli', plate: 20, region: 'Ege' },
  { id: '365', name: 'Tekirdağ', plate: 59, region: 'Marmara' },
  { id: '367', name: 'Bolu', plate: 14, region: 'Karadeniz' },
  { id: '368', name: 'Düzce', plate: 81, region: 'Karadeniz' },
  { id: '369', name: 'Zonguldak', plate: 67, region: 'Karadeniz' },
  { id: '370', name: 'Çanakkale', plate: 17, region: 'Marmara' },
  { id: '371', name: 'Edirne', plate: 22, region: 'Marmara' },
  { id: '372', name: 'Kırklareli', plate: 39, region: 'Marmara' },
  { id: '373', name: 'Afyonkarahisar', plate: 3, region: 'Ege' },
  { id: '374', name: 'Isparta', plate: 32, region: 'Akdeniz' },
  { id: '375', name: 'Burdur', plate: 15, region: 'Akdeniz' },
  { id: '377', name: 'Kütahya', plate: 43, region: 'Ege' },
  { id: '378', name: 'Uşak', plate: 64, region: 'Ege' },
  { id: '379', name: 'Ordu', plate: 52, region: 'Karadeniz' },
  { id: '380', name: 'Giresun', plate: 28, region: 'Karadeniz' },
  { id: '381', name: 'Rize', plate: 53, region: 'Karadeniz' },
  { id: '384', name: 'Erzurum', plate: 25, region: 'Doğu Anadolu' },
  { id: '385', name: 'Van', plate: 65, region: 'Doğu Anadolu' },
  { id: '386', name: 'Şanlıurfa', plate: 63, region: 'Güneydoğu' },
];

const OPERATORS: Array<{ name: string; slug: string; logo: string; rating: number; layout: string; amenities: string[] }> = [
  { name: 'Kamil Koç', slug: 'kamil-koc', logo: '/obilet/ops/3195.png', rating: 4.4, layout: '2+2', amenities: ['Wi-Fi', 'Prize', 'Servis', 'İkram'] },
  { name: 'Metro Turizm', slug: 'metro-turizm', logo: '/obilet/ops/330.png', rating: 4.2, layout: '2+2', amenities: ['Wi-Fi', 'Prize', 'İkram'] },
  { name: 'Pamukkale Turizm', slug: 'pamukkale', logo: '/obilet/ops/3421.png', rating: 4.3, layout: '2+2', amenities: ['Wi-Fi', 'Prize', 'Servis'] },
  { name: 'Süha Turizm', slug: 'suha', logo: '/obilet/ops/33752.png', rating: 4.0, layout: '2+2', amenities: ['Prize', 'İkram'] },
  { name: 'Varan Turizm', slug: 'varan', logo: '/obilet/ops/33780.png', rating: 4.5, layout: '2+1', amenities: ['Wi-Fi', 'Prize', 'Servis', 'Geniş koltuk'] },
  { name: 'FlixBus', slug: 'flixbus', logo: '/obilet/ops/55746.png', rating: 4.1, layout: '2+2', amenities: ['Wi-Fi', 'Prize', 'USB'] },
  { name: 'Ürgüp Seyahat', slug: 'urgup', logo: '/obilet/ops/32973.png', rating: 4.1, layout: '2+2', amenities: ['Prize', 'İkram'] },
  { name: 'Aksakal Seyahat', slug: 'aksakal', logo: '/obilet/ops/32986.png', rating: 3.9, layout: '2+2', amenities: ['Prize'] },
  { name: 'Kula Birlik', slug: 'kula-birlik', logo: '/obilet/ops/3382.png', rating: 3.8, layout: '2+2', amenities: ['Prize'] },
  { name: 'Hatay SAS Seyahat', slug: 'hatay-sas', logo: '/obilet/ops/33015.png', rating: 4.0, layout: '2+2', amenities: ['Wi-Fi', 'Prize'] },
  { name: 'Dinar Turizm', slug: 'dinar', logo: '/obilet/ops/33780.png', rating: 3.7, layout: '2+2', amenities: ['Prize'] },
  { name: 'Lider Çerkeş Turizm', slug: 'lider-cerkes', logo: '/obilet/ops/26239.png', rating: 3.8, layout: '2+2', amenities: ['Prize'] },
  { name: 'Turay Seyahat', slug: 'turay', logo: '/obilet/ops/55746.png', rating: 3.9, layout: '2+2', amenities: ['Prize'] },
  { name: 'Güney Akdeniz Seyahat', slug: 'guney-akdeniz', logo: '/obilet/ops/3460.png', rating: 4.0, layout: '2+2', amenities: ['Wi-Fi', 'Prize'] },
  { name: 'Yeni Gümüşhane Turizm', slug: 'yeni-gumushane', logo: '/obilet/ops/32519.png', rating: 3.8, layout: '2+2', amenities: ['Prize'] },
  { name: 'Karabük Doğuş', slug: 'karabuk-dogus', logo: '/obilet/ops/32293.png', rating: 3.9, layout: '2+2', amenities: ['Prize'] },
  { name: 'Mersin Seyahat', slug: 'mersin-seyahat', logo: '/obilet/ops/3448.png', rating: 4.0, layout: '2+2', amenities: ['Wi-Fi', 'Prize'] },
  { name: 'Lüks Oklar Seyahat', slug: 'luks-oklar', logo: '/obilet/ops/32620.png', rating: 3.9, layout: '2+2', amenities: ['Prize'] },
  { name: 'Ali Osman Ulusoy', slug: 'ulusoy', logo: '/obilet/ops/3421.png', rating: 4.4, layout: '2+1', amenities: ['Wi-Fi', 'Prize', 'Servis', 'İkram'] },
  { name: 'Nilüfer Turizm', slug: 'nilufer', logo: '/obilet/ops/366.png', rating: 4.1, layout: '2+2', amenities: ['Wi-Fi', 'Prize'] },
  { name: 'Boss Turizm', slug: 'boss', logo: '/obilet/ops/33752.png', rating: 4.0, layout: '2+2', amenities: ['Prize', 'İkram'] },
  { name: 'Kontur Turizm', slug: 'kontur', logo: '/obilet/ops/330.png', rating: 4.2, layout: '2+2', amenities: ['Wi-Fi', 'Servis'] },
  { name: 'Anadolu Ulaşım', slug: 'anadolu-ulasim', logo: '/obilet/ops/3195.png', rating: 4.0, layout: '2+2', amenities: ['Prize'] },
  { name: 'Efetur', slug: 'efetur', logo: '/obilet/ops/3421.png', rating: 4.1, layout: '2+2', amenities: ['Prize', 'İkram'] },
  { name: 'Birlik Turizm', slug: 'birlik', logo: '/obilet/ops/3382.png', rating: 3.8, layout: '2+2', amenities: ['Prize'] },
  { name: 'Has Turizm', slug: 'has-turizm', logo: '/obilet/ops/32986.png', rating: 3.9, layout: '2+2', amenities: ['Prize'] },
  { name: 'Sivas Huzur Turizm', slug: 'sivas-huzur', logo: '/obilet/ops/32973.png', rating: 4.0, layout: '2+2', amenities: ['Prize'] },
  { name: 'Tokat Yıldızı', slug: 'tokat-yildizi', logo: '/obilet/ops/32293.png', rating: 3.8, layout: '2+2', amenities: ['Prize'] },
  { name: 'Yıldırım Turizm', slug: 'yildirim', logo: '/obilet/ops/33780.png', rating: 3.9, layout: '2+2', amenities: ['Prize'] },
  { name: 'Özlem Turizm', slug: 'ozlem', logo: '/obilet/ops/3460.png', rating: 4.0, layout: '2+2', amenities: ['Wi-Fi', 'Prize'] },
  { name: 'İstanbul Seyahat', slug: 'istanbul-seyahat', logo: '/obilet/ops/3195.png', rating: 4.2, layout: '2+1', amenities: ['Wi-Fi', 'Prize', 'Servis'] },
  { name: 'Ege Turizm', slug: 'ege-turizm', logo: '/obilet/ops/383.png', rating: 4.1, layout: '2+2', amenities: ['Wi-Fi', 'Prize'] },
  { name: 'Akdeniz Ulaşım', slug: 'akdeniz-ulasim', logo: '/obilet/ops/3448.png', rating: 4.0, layout: '2+2', amenities: ['Prize'] },
  { name: 'Karadeniz Seyahat', slug: 'karadeniz-seyahat', logo: '/obilet/ops/32519.png', rating: 4.0, layout: '2+2', amenities: ['Wi-Fi', 'Prize'] },
  { name: 'Doğu Ekspres', slug: 'dogu-ekspres', logo: '/obilet/ops/33015.png', rating: 4.1, layout: '2+1', amenities: ['Wi-Fi', 'Prize', 'İkram'] },
  { name: 'GAP Turizm', slug: 'gap-turizm', logo: '/obilet/ops/330.png', rating: 3.9, layout: '2+2', amenities: ['Prize'] },
  { name: 'Mezopotamya Turizm', slug: 'mezopotamya', logo: '/obilet/ops/3460.png', rating: 3.9, layout: '2+2', amenities: ['Prize'] },
  { name: 'Toros Seyahat', slug: 'toros', logo: '/obilet/ops/3448.png', rating: 4.0, layout: '2+2', amenities: ['Wi-Fi', 'Prize'] },
  { name: 'Rumeli Turizm', slug: 'rumeli', logo: '/obilet/ops/26239.png', rating: 4.0, layout: '2+2', amenities: ['Prize'] },
  { name: 'Trakya Turizm', slug: 'trakya', logo: '/obilet/ops/32293.png', rating: 3.9, layout: '2+2', amenities: ['Prize'] },
  { name: 'Boğaziçi Turizm', slug: 'bogazici', logo: '/obilet/ops/3195.png', rating: 4.2, layout: '2+1', amenities: ['Wi-Fi', 'Servis'] },
  { name: 'Marmara Ulaşım', slug: 'marmara-ulasim', logo: '/obilet/ops/366.png', rating: 4.1, layout: '2+2', amenities: ['Wi-Fi', 'Prize'] },
  { name: 'Kapadokya Turizm', slug: 'kapadokya', logo: '/obilet/ops/32973.png', rating: 4.2, layout: '2+2', amenities: ['Wi-Fi', 'Prize', 'İkram'] },
  { name: 'Pamukkale Express', slug: 'pamukkale-express', logo: '/obilet/ops/3421.png', rating: 4.1, layout: '2+2', amenities: ['Wi-Fi', 'Prize'] },
  { name: 'Anadolu Jet Bus', slug: 'anadolu-jet-bus', logo: '/obilet/ops/55746.png', rating: 4.0, layout: '2+2', amenities: ['Wi-Fi', 'USB'] },
  { name: 'YHT Aktarma', slug: 'yht-aktarma', logo: '/obilet/ops/33752.png', rating: 4.1, layout: '2+2', amenities: ['Prize', 'Servis'] },
  { name: 'Van Gölü Turizm', slug: 'van-golu', logo: '/obilet/ops/32519.png', rating: 3.9, layout: '2+2', amenities: ['Prize'] },
  { name: 'Erzurum Seyahat', slug: 'erzurum-seyahat', logo: '/obilet/ops/32986.png', rating: 4.0, layout: '2+2', amenities: ['Prize', 'İkram'] },
  { name: 'Çukurova Turizm', slug: 'cukurova', logo: '/obilet/ops/33015.png', rating: 4.0, layout: '2+2', amenities: ['Wi-Fi', 'Prize'] },
  { name: 'Toroslar Seyahat', slug: 'toroslar', logo: '/obilet/ops/3448.png', rating: 3.8, layout: '2+2', amenities: ['Prize'] },
  { name: 'Aksaray Turizm', slug: 'aksaray', logo: '/obilet/ops/3382.png', rating: 3.9, layout: '2+2', amenities: ['Prize'] },
  { name: 'Nevşehir Seyahat', slug: 'nevsehir-seyahat', logo: '/obilet/ops/32973.png', rating: 4.0, layout: '2+2', amenities: ['Prize'] },
  { name: 'Kırşehir Turizm', slug: 'kirsehir', logo: '/obilet/ops/32986.png', rating: 3.8, layout: '2+2', amenities: ['Prize'] },
  { name: 'Yozgat Turizm', slug: 'yozgat', logo: '/obilet/ops/32293.png', rating: 3.9, layout: '2+2', amenities: ['Prize'] },
  { name: 'Çorum Seyahat', slug: 'corum-seyahat', logo: '/obilet/ops/33780.png', rating: 4.0, layout: '2+2', amenities: ['Prize'] },
  { name: 'Amasya Turizm', slug: 'amasya', logo: '/obilet/ops/32519.png', rating: 4.0, layout: '2+2', amenities: ['Prize'] },
  { name: 'Kastamonu Seyahat', slug: 'kastamonu', logo: '/obilet/ops/3460.png', rating: 3.9, layout: '2+2', amenities: ['Prize'] },
  { name: 'Sinop Turizm', slug: 'sinop', logo: '/obilet/ops/32620.png', rating: 3.9, layout: '2+2', amenities: ['Prize'] },
  { name: 'Bartın Ulaşım', slug: 'bartin', logo: '/obilet/ops/32986.png', rating: 3.8, layout: '2+2', amenities: ['Prize'] },
  { name: 'Zonguldak Seyahat', slug: 'zonguldak-seyahat', logo: '/obilet/ops/32519.png', rating: 3.9, layout: '2+2', amenities: ['Prize', 'İkram'] },
];

const SERVICE_POOL = ['Wi-Fi', 'Prize', 'Servis', 'İkram', 'USB', 'Geniş koltuk'];

function pickSeats(total: number): { sold: number[]; female: number[]; available: number } {
  const sold: number[] = [];
  const female: number[] = [];
  const ratio = 0.18 + rand() * 0.55;
  for (let seat = 1; seat <= total; seat += 1) {
    if (rand() < ratio) {
      sold.push(seat);
      if (rand() < 0.45) female.push(seat);
    }
  }
  return { sold, female, available: total - sold.length };
}

function priceFor(originPlate: number, destinationPlate: number): number {
  const base = 320 + ((originPlate * 31 + destinationPlate * 17) % 420);
  return Math.round(base / 10) * 10 + 0.99 - 0.99; // whole lira prices
}

function durationFor(origin: string, destination: string): number {
  const a = CITIES.find((c) => c.id === origin);
  const b = CITIES.find((c) => c.id === destination);
  if (!a || !b) return 300;
  const plateDiff = Math.abs(a.plate - b.plate);
  return 180 + plateDiff * 6 + Math.round(rand() * 60);
}

function isoDate(offsetDays: number): string {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

async function main() {
  console.log('[seed] starting');

  for (const city of CITIES) {
    await prisma.city.upsert({ where: { id: city.id }, update: { name: city.name, plate: city.plate, region: city.region }, create: city });
  }
  console.log(`[seed] cities ${CITIES.length}`);

  const operatorIds = new Map<string, string>();
  for (const op of OPERATORS) {
    const row = await prisma.operator.upsert({
      where: { slug: op.slug },
      update: { name: op.name, logo: op.logo, rating: op.rating, layout: op.layout, amenities: op.amenities },
      create: { id: op.slug, name: op.name, slug: op.slug, logo: op.logo, rating: op.rating, layout: op.layout, amenities: op.amenities },
    });
    operatorIds.set(op.slug, row.id);
  }
  console.log(`[seed] operators ${OPERATORS.length}`);

  const routes: Array<[string, string]> = [];
  const bigCities = ['349', '350', '356', '383', '348', '366', '357', '376', '389', '382'];
  for (const o of bigCities) {
    for (const d of bigCities) {
      if (o !== d) routes.push([o, d]);
    }
  }
  for (const c of CITIES) {
    if (!bigCities.includes(c.id)) {
      routes.push(['356', c.id]);
      routes.push([c.id, '356']);
      if (c.id !== '349') routes.push(['349', c.id]);
      if (c.id !== '350') routes.push(['350', c.id]);
    }
  }

  const departHours = [1, 2, 3, 4, 6, 7, 8, 9, 10, 11, 13, 14, 15, 16, 17, 18, 20, 21, 22, 23, 23];
  const now = new Date();
  const batch: Prisma.TripUncheckedCreateInput[] = [];

  for (let offset = 0; offset < 14; offset += 1) {
    const date = isoDate(offset);
    for (const [originId, destinationId] of routes) {
      const operatorPool = [...OPERATORS].sort(() => rand() - 0.5).slice(0, 2 + Math.floor(rand() * 4));
      for (const op of operatorPool) {
        const hour = departHours[Math.floor(rand() * departHours.length)];
        const minute = [0, 10, 15, 30, 45, 50][Math.floor(rand() * 6)];
        const departureAt = new Date(`${date}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00+03:00`);
        if (offset === 0 && departureAt.getTime() < now.getTime()) continue;

        const durationMinutes = durationFor(originId, destinationId) + Math.round(rand() * 40);
        const arrivalAt = new Date(departureAt.getTime() + durationMinutes * 60000);
        const totalSeats = op.layout === '2+1' ? 38 : 46;
        const { sold, female, available } = pickSeats(totalSeats);
        const id = `${originId}-${destinationId}-${date}-${op.slug}-${hour}${minute}`;
        const price = priceFor(
          CITIES.find((c) => c.id === originId)?.plate ?? 34,
          CITIES.find((c) => c.id === destinationId)?.plate ?? 6,
        );

        batch.push({
          id,
          source: 'seed',
          operatorId: operatorIds.get(op.slug)!,
          originId,
          destinationId,
          departureAt,
          arrivalAt,
          durationMinutes,
          price,
          totalSeats,
          availableSeats: available,
          soldSeats: sold,
          femaleSeats: female,
          busType: op.layout === '2+1' ? 'Premium 2+1' : 'Standart 2+2',
          services: op.amenities.filter((s) => SERVICE_POOL.includes(s)).concat(op.amenities.length ? [] : ['Prize']),
        });
      }
    }
  }

  let tripCount = 0;
  for (let i = 0; i < batch.length; i += 500) {
    const chunk = batch.slice(i, i + 500);
    const result = await prisma.trip.createMany({ data: chunk, skipDuplicates: true });
    tripCount += result.count;
  }
  console.log(`[seed] trips ${tripCount}`);

  const adminEmail = (process.env.ADMIN_EMAIL || 'operator@obilet.local').toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD || 'ChangeMe!2026';
  const totpSecret = process.env.ADMIN_TOTP_SECRET || 'JBSWY3DPEHPK3PXP';
  const passwordHash = await bcrypt.hash(adminPassword, 12);
  await prisma.adminUser.upsert({
    where: { email: adminEmail },
    update: { passwordHash, totpSecret, displayName: 'Operatör' },
    create: {
      id: 'admin-operator',
      email: adminEmail,
      passwordHash,
      totpSecret,
      displayName: 'Operatör',
    },
  });
  console.log(`[seed] admin ${adminEmail}`);

  const settings: Array<[string, string]> = [
    ['sound', 'on'],
    ['browserNotifications', 'off'],
    ['sessionHours', String(process.env.ADMIN_SESSION_HOURS || 12)],
    ['ipAllowlist', process.env.ADMIN_IP_ALLOWLIST || ''],
  ];
  for (const [key, value] of settings) {
    await prisma.setting.upsert({ where: { key }, update: { value }, create: { key, value } });
  }

  const demoId = `demo${crypto.randomBytes(4).toString('hex')}`;
  console.log('[seed] done');
  console.log(`[seed] admin totp secret (base32): ${totpSecret}`);
  console.log(`[seed] demo session id sample: ${demoId}`);
}

main()
  .catch((err) => {
    console.error('[seed] failed', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
