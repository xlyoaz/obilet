import type { Metadata, Viewport } from 'next';
import './panel.css';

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

/**
 * Panel layout wraps the root layout's <html>/<body> — it must not emit its
 * own, or the DOM becomes invalid and Tailwind utilities stop resolving.
 */
export default function PanelLayout({ children }: { children: React.ReactNode }) {
  return <div className="panel-root">{children}</div>;
}
