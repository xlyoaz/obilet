import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Ucuz Otobüs Bileti Fiyatları, Otobüs Bileti Al - obilet.com',
  description:
    "Ucuz otobüs bileti fiyatları Obilet'te! Tüm firmaların seferlerini karşılaştır, sana en uygun otobüs biletini satın al, rahatça yolculuk et!",
  icons: {
    icon: [
      { url: '/obilet/favicon.svg', type: 'image/svg+xml' },
    ],
  },
  openGraph: {
    title: 'Ucuz Otobüs Bileti Fiyatları, Otobüs Bileti Al - obilet.com',
    description:
      "Tüm firmaların seferlerini karşılaştır, sana en uygun otobüs biletini satın al.",
    type: 'website',
    locale: 'tr_TR',
    siteName: 'obilet',
  },
  other: {
    'content-language': 'tr-TR',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#d23b38',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr-TR">
      <body>{children}</body>
    </html>
  );
}
