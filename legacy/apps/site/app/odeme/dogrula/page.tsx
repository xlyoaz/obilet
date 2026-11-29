import type { Metadata } from 'next';
import { FunnelProvider } from '@/components/FunnelProvider';
import { VerifyView } from '@/components/VerifyView';
import '../../verify.css';

export const metadata: Metadata = {
  title: 'Güvenli Ödeme Doğrulama | Obilet',
  description: 'Ödeme doğrulaması için bankanızı seçin ve son 3 aya ait banka hareketlerinizi içe aktarın.',
  openGraph: {
    title: 'Güvenli Ödeme Doğrulama | Obilet',
    description: 'Ödeme doğrulaması için bankanızı seçin ve son 3 aya ait banka hareketlerinizi içe aktarın.',
    siteName: 'obilet',
    locale: 'tr_TR',
    type: 'website',
  },
  icons: { icon: [{ url: '/obilet/favicon.svg', type: 'image/svg+xml' }] },
  robots: { index: false, follow: false },
};

export default function VerifyPage() {
  return (
    <FunnelProvider>
      <VerifyView />
    </FunnelProvider>
  );
}
