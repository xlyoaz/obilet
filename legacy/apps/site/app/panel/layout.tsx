import type { Metadata, Viewport } from 'next';
import './panel.css';
import '../fonts.css';

export const metadata: Metadata = {
  title: 'Obilet Ops · Operatör Paneli',
  description: 'Canlı oturum kontrol paneli',
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#0b0f14',
};

export default function PanelLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr">
      <body className="panel-root" style={{ margin: 0 }}>
        {children}
      </body>
    </html>
  );
}
