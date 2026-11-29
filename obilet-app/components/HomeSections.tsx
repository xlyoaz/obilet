'use client';

import { useCallback, useState } from 'react';
import { useRouter } from 'next/navigation';
import { messages } from '@/lib/shared';
import { findProvinceByName, searchProvinces } from '@/lib/cities';

/** Real obilet homepage content, extracted from the ZIP. */

const POPULAR_ROUTES: Array<{ origin: string; destination: string; price: number }> = [
  { origin: 'Ankara', destination: 'İstanbul', price: 525 },
  { origin: 'İstanbul', destination: 'Ankara', price: 500 },
  { origin: 'İstanbul', destination: 'Bursa', price: 500 },
  { origin: 'Ankara', destination: 'İzmir', price: 700 },
  { origin: 'Bursa', destination: 'İstanbul', price: 500 },
  { origin: 'İzmir', destination: 'Ankara', price: 630 },
  { origin: 'İstanbul', destination: 'İzmir', price: 1085 },
  { origin: 'İzmir', destination: 'İstanbul', price: 1200 },
  { origin: 'Ankara', destination: 'Bursa', price: 420 },
  { origin: 'Antalya', destination: 'Ankara', price: 800 },
  { origin: 'Bursa', destination: 'Ankara', price: 420 },
  { origin: 'Konya', destination: 'İstanbul', price: 690 },
];

const POPULAR_CITIES = [
  'Ankara',
  'İstanbul',
  'İzmir',
  'Bursa',
  'Antalya',
  'Konya',
  'Adana',
  'Eskişehir',
  'Kayseri',
  'Mersin',
  'Samsun',
  'Trabzon',
  'Gaziantep',
  'Diyarbakır',
  'Muğla',
  'Denizli',
];

const OPERATOR_LOGOS = [
  { src: '/obilet/ops/3195.png', name: 'Kamil Koç' },
  { src: '/obilet/ops/330.png', name: 'Metro Turizm' },
  { src: '/obilet/ops/3421.png', name: 'Pamukkale Turizm' },
  { src: '/obilet/ops/33752.png', name: 'Süha Turizm' },
  { src: '/obilet/ops/33780.png', name: 'Varan Turizm' },
  { src: '/obilet/ops/55746.png', name: 'FlixBus' },
  { src: '/obilet/ops/32973.png', name: 'Ürgüp Seyahat' },
  { src: '/obilet/ops/3448.png', name: 'Mersin Seyahat' },
  { src: '/obilet/ops/32519.png', name: 'Yeni Gümüşhane' },
  { src: '/obilet/ops/33015.png', name: 'Hatay SAS' },
];

const FAQ: Array<{ q: string; a: string }> = [
  {
    q: "obilet'te hangi otobüs firmaları bulunuyor?",
    a: "obilet'te Kamil Koç, Metro Turizm, Pamukkale, Ali Osman Ulusoy gibi Türkiye'nin dört bir yanına seferler düzenleyen yüzlerce otobüs firmasına ulaşabilirsiniz.",
  },
  {
    q: "obilet'ten otobüs biletimi nasıl satın alabilirim?",
    a: 'obilet\'ten otobüs bileti satın almak için web sitemizi veya mobil uygulamalarımızı kullanabilirsiniz. Seyahat etmek istediğiniz yeri ve tarihi girdikten sonra tüm seferleri karşılaştırabilir, size uygun sefer için yolcu ve kart bilgilerinizi girerek biletinizi satın alabilirsiniz.',
  },
  {
    q: 'obilet güvenilir mi?',
    a: 'obilet üzerinden biletinizi güvenle satın alabilirsiniz. Sitemizden yapacağınız tüm satın alım işlemleri SSL sertifikası ile güvence altındadır. Ayrıca otobüs bileti satın alırken ödeme adımında 3D Secure güvenlik protokolü bulunmaktadır.',
  },
  {
    q: 'Otobüs biletimi iptal edebilir miyim?',
    a: 'Otobüs biletinizi firmaların belirlediği iptal koşulları doğrultusunda iptal edebilirsiniz. İptal koşulları satın alma aşamasında size bildirilir.',
  },
  {
    q: 'Otobüs biletimi iptal ettiğimde, iadem ne zaman gerçekleşir?',
    a: "İptal işleminiz onaylandıktan sonra ücret iadesi, hiçbir kesinti olmadan bankanıza aktarılır. Ödediğiniz tutar bankanızın iade prosedürlerine bağlı olarak 7 iş günü içerisinde hesabınıza yansır. Banka kartları ile yapılan işlemlerde bu süreç 1-20 iş gününü bulabilir. İade süreci tamamen bankanıza bağlıdır ve obilet'in müdahale etme hakkı yoktur.",
  },
];

const VALUES = [
  {
    title: '7/24 Müşteri Hizmetleri',
    body: 'obilet.com ve obilet mobil uygulamaları üzerinden yapacağınız tüm işlemlerde müşteri hizmetleri ekibimiz 7/24 yanınızda. Bir tıkla destek ekibimize bağlanabilirsiniz.',
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 13a8 8 0 0 1 16 0" />
        <rect x="2.5" y="13" width="4" height="6" rx="1.6" />
        <rect x="17.5" y="13" width="4" height="6" rx="1.6" />
        <path d="M19.5 19a3.5 3.5 0 0 1-3.5 3h-2" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    title: 'Güvenli Ödeme',
    body: 'Tüm otobüs bilet alım işlemlerinizi ister evinizden, ister ofisinizden ya da dilerseniz cep telefonunuzdan kolay, hızlı ve güvenilir bir şekilde gerçekleştirebilirsiniz.',
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 2l8 3v6c0 5-3.5 8.5-8 11-4.5-2.5-8-6-8-11V5z" />
        <path d="M8.5 12l2.5 2.5 4.5-5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    title: 'Bütçe Dostu',
    body: 'obilet size tüm firmaların otobüs biletlerini sorgulama ve karşılaştırma imkanı sunar. Bu sayede bütçenize uygun otobüs biletini rahatlıkla bulabilir ve satın alabilirsiniz.',
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M3 11l8-8 10 10-8 8z" />
        <circle cx="8.5" cy="8.5" r="1.5" />
      </svg>
    ),
  },
  {
    title: 'Seçkin Firmalar',
    body: "obilet olarak seçkin otobüs firmalarını sizler için bir araya getirdik. Firmaların otobüs biletlerini obilet'te karşılaştırabilir, uygun otobüs biletini bulabilir ve çevrimiçi bir şekilde satın alabilirsiniz.",
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 16V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v10a1 1 0 0 1-1 1h-1a2 2 0 1 1-4 0H9a2 2 0 1 1-4 0H5a1 1 0 0 1-1-1z" />
        <path d="M6 7v4h12V7" />
      </svg>
    ),
  },
];

function Arrow() {
  return (
    <svg viewBox="0 0 10 10" aria-hidden="true">
      <path d="M0 5l4-4v3h6v2H4v3z" />
    </svg>
  );
}

/**
 * Sections below the search card. Route/city clicks pre-fill the search and
 * jump straight into the funnel, so the whole homepage is functional rather
 * than decorative.
 */
export function HomeSections({ onPrefill }: { onPrefill: (origin: string, destination: string) => void }) {
  const router = useRouter();
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const goRoute = useCallback(
    (origin: string, destination: string) => {
      const o = findProvinceByName(origin) ?? searchProvinces(origin, 1)[0]?.province;
      const d = findProvinceByName(destination) ?? searchProvinces(destination, 1)[0]?.province;
      if (!o || !d) return;
      onPrefill(o.name, d.name);
      const today = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Europe/Istanbul',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(new Date());
      const qs = new URLSearchParams({ o: o.id, d: d.id, on: o.name, dn: d.name, date: today }).toString();
      window.location.href = `/mirror/sefer.html?${qs}`;
    },
    [onPrefill, router],
  );

  return (
    <>
      {/* ---------- headline ---------- */}
      <h1 className="ob-tagline">
        Türkiye&apos;nin Önde Gelen <strong>Otobüs Bileti</strong> Sitesi
      </h1>

      {/* ---------- four value props ---------- */}
      <div className="ob-values">
        {VALUES.map((value) => (
          <div key={value.title} className="ob-value">
            <span className="ob-value__icon">{value.icon}</span>
            <div className="ob-value__title">{value.title}</div>
            <p className="ob-value__body">{value.body}</p>
          </div>
        ))}
      </div>

      {/* ---------- popular routes ---------- */}
      <section className="ob-section">
        <div className="ob-section__head">
          <h2 className="ob-section__title">Popüler Otobüs Seferleri</h2>
        </div>
        <div className="ob-routes">
          {POPULAR_ROUTES.map((route) => (
            <button
              key={`${route.origin}-${route.destination}`}
              type="button"
              className="ob-route"
              onClick={() => goRoute(route.origin, route.destination)}
            >
              <span className="ob-route__data">
                <span className="ob-route__name">
                  {route.origin} - {route.destination}
                </span>
                <span className="ob-route__kind">Otobüs Bileti</span>
              </span>
              <span className="ob-route__price">
                {route.price} TL <Arrow />
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* ---------- operator strip ---------- */}
      <section className="ob-section">
        <div className="ob-section__head">
          <h2 className="ob-section__title">Popüler Otobüs Firmaları</h2>
          <span className="ob-section__more">Tüm firmalar</span>
        </div>
        <div className="ob-slider">
          {OPERATOR_LOGOS.map((logo) => (
            <div key={logo.src + logo.name} className="ob-slider__item" title={logo.name}>
              <img src={logo.src} alt={logo.name} width={80} height={40} loading="lazy" />
            </div>
          ))}
        </div>
      </section>

      {/* ---------- cities ---------- */}
      <section className="ob-section">
        <div className="ob-section__head">
          <h2 className="ob-section__title">Seferlerin En Sık Olduğu Şehirler</h2>
        </div>
        <div className="ob-cities">
          {POPULAR_CITIES.map((city) => (
            <button
              key={city}
              type="button"
              className="ob-city"
              onClick={() => {
                const province = findProvinceByName(city);
                if (province) onPrefill(province.name, '');
              }}
            >
              {city}
            </button>
          ))}
        </div>
      </section>

      {/* ---------- FAQ ---------- */}
      <section className="ob-section">
        <div className="ob-section__head">
          <h2 className="ob-section__title">Sıkça Sorulan Sorular</h2>
        </div>
        <div className="ob-faq">
          {FAQ.map((item, index) => {
            const open = openFaq === index;
            return (
              <div key={item.q} className={`ob-faq__item${open ? ' ob-faq__item--open' : ''}`}>
                <button
                  type="button"
                  className="ob-faq__q"
                  aria-expanded={open}
                  onClick={() => setOpenFaq(open ? null : index)}
                >
                  <span>{item.q}</span>
                  <span className="ob-faq__chev" aria-hidden="true">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                      <path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </span>
                </button>
                {open && <div className="ob-faq__a">{item.a}</div>}
              </div>
            );
          })}
        </div>
      </section>

      {/* ---------- app badges ---------- */}
      <div className="ob-appbar">
        <span className="ob-appbar__title">Mobil Uygulamalar</span>
        <div className="ob-appbar__links">
          <span className="ob-store">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M16.4 12.9c0-2.2 1.8-3.3 1.9-3.4-1-1.5-2.6-1.7-3.2-1.7-1.3-.1-2.6.8-3.3.8-.7 0-1.7-.8-2.8-.8-1.5 0-2.8.9-3.6 2.2-1.5 2.6-.4 6.5 1.1 8.6.7 1 1.6 2.2 2.7 2.1 1.1 0 1.5-.7 2.8-.7s1.7.7 2.8.7c1.2 0 1.9-1 2.6-2.1.8-1.2 1.2-2.4 1.2-2.4s-2.2-.9-2.2-3.3zM14.2 6.3c.6-.7 1-1.7.9-2.7-.9 0-2 .6-2.7 1.3-.6.7-1.1 1.7-.9 2.7 1 .1 2-.6 2.7-1.3z" />
            </svg>
            App Store
          </span>
          <span className="ob-store">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M3.6 2.3c-.3.3-.5.8-.5 1.4v16.6c0 .6.2 1.1.5 1.4l.1.1 9.3-9.3v-.2L3.6 2.3zm10.6 10.6L5 22l9.6-5.5 2-.8-2.4-2.6zm2.6-1.5l-2.4-2.4-8.6-4.9L15 8.5l2.4-2.4 2.1 1.2c.9.5.9 1.9 0 2.4l-2.7 1.7z" />
            </svg>
            Google Play
          </span>
          <span className="ob-store">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 2l8.7 5v10L12 22 3.3 17V7z" opacity=".9" />
            </svg>
            AppGallery
          </span>
        </div>
      </div>

      {/* ---------- footer ---------- */}
      <footer className="ob-footer">
        <div className="ob-footer__inner">
          <div className="ob-footer__col">
            <h3>Kurumsal</h3>
            <ul>
              <li>
                <span>Hakkımızda</span>
              </li>
              <li>
                <span>Ödüllerimiz</span>
              </li>
              <li>
                <span>Otobüs Bileti Rehberi</span>
              </li>
              <li>
                <span>Kariyer</span>
              </li>
            </ul>
          </div>
          <div className="ob-footer__col">
            <h3>Yardım</h3>
            <ul>
              <li>
                <span>Seyahat Sorgula</span>
              </li>
              <li>
                <span>Bilet Sorgulama, İptal ve Değişim</span>
              </li>
              <li>
                <span>Sıkça Sorulan Sorular</span>
              </li>
              <li>
                <span>İletişim</span>
              </li>
            </ul>
          </div>
          <div className="ob-footer__col">
            <h3>Popüler</h3>
            <ul>
              <li>
                <span>Otobüs Firmaları</span>
              </li>
              <li>
                <span>Otobüs Bileti</span>
              </li>
              <li>
                <span>Uçak Bileti</span>
              </li>
              <li>
                <span>Otel Rezervasyonu</span>
              </li>
            </ul>
          </div>
          <div className="ob-footer__col">
            <h3>Mobil Uygulamalar</h3>
            <ul>
              <li>
                <span>App Store</span>
              </li>
              <li>
                <span>Google Play</span>
              </li>
              <li>
                <span>AppGallery</span>
              </li>
            </ul>
            <h3 style={{ marginTop: 14 }}>Bizi Takip Edin</h3>
            <ul>
              <li>
                <span>X · Facebook · Instagram</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="ob-footer__bottom">
          <span className="ob-footer__brand">
            <b>o</b> obilet
          </span>
          <span>© 2026 obilet.com — Tüm hakları saklıdır.</span>
          <div className="ob-footer__socials">
            <a href="#" aria-label="X" onClick={(event) => event.preventDefault()}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M18.2 2H21l-6.1 7 7.2 13h-6.6l-4.4-7.7L4.8 22H2l6.5-7.5L1.6 2h6.8l4 7.1z" />
              </svg>
            </a>
            <a href="#" aria-label="Facebook" onClick={(event) => event.preventDefault()}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M13.5 22v-8h2.8l.4-3.2h-3.2V8.7c0-.9.3-1.6 1.7-1.6h1.6V4.2C16.4 4.1 15.4 4 14.3 4c-2.5 0-4.2 1.5-4.2 4.3v2.5H7.3V14h2.8v8z" />
              </svg>
            </a>
            <a href="#" aria-label="Instagram" onClick={(event) => event.preventDefault()}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 2.2c3.2 0 3.6 0 4.9.1 1.2.1 1.8.3 2.2.4.6.2 1 .5 1.4.9.4.4.7.8.9 1.4.2.4.4 1 .4 2.2.1 1.3.1 1.7.1 4.9s0 3.6-.1 4.9c-.1 1.2-.3 1.8-.4 2.2-.2.6-.5 1-.9 1.4-.4.4-.8.7-1.4.9-.4.2-1 .4-2.2.4-1.3.1-1.7.1-4.9.1s-3.6 0-4.9-.1c-1.2-.1-1.8-.3-2.2-.4-.6-.2-1-.5-1.4-.9-.4-.4-.7-.8-.9-1.4-.2-.4-.4-1-.4-2.2C2.2 15.6 2.2 15.2 2.2 12s0-3.6.1-4.9c.1-1.2.3-1.8.4-2.2.2-.6.5-1 .9-1.4.4-.4.8-.7 1.4-.9.4-.2 1-.4 2.2-.4C8.4 2.2 8.8 2.2 12 2.2zm0 4.9a4.9 4.9 0 1 0 0 9.8 4.9 4.9 0 0 0 0-9.8zm0 8.1a3.2 3.2 0 1 1 0-6.4 3.2 3.2 0 0 1 0 6.4zm6.2-8.3a1.1 1.1 0 1 1-2.3 0 1.1 1.1 0 0 1 2.3 0z" />
              </svg>
            </a>
          </div>
        </div>
      </footer>
    </>
  );
}
