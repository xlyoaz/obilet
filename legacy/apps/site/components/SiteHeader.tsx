'use client';

import { messages } from '@obilet/shared';
import { ObiletLogo } from './ObiletLogo';
import type { Step } from '@obilet/shared';

export function SiteHeader({
  stepLabel,
  showBack,
  onBack,
  right,
}: {
  stepLabel?: string;
  showBack?: boolean;
  onBack?: () => void;
  right?: React.ReactNode;
}) {
  return (
    <header className="ob-header">
      <div className="ob-header__inner">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {showBack && (
            <button type="button" className="ob-back" onClick={onBack} aria-label={messages.common.back}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M15 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          )}
          <a href="/" className="ob-logo" aria-label="obilet">
            <ObiletLogo height={20} />
          </a>
        </div>
        <div className="ob-header__right">
          {stepLabel && <span className="ob-header__step">{stepLabel}</span>}
          {right}
        </div>
      </div>
    </header>
  );
}

const STEP_TITLES: Record<string, string> = {
  TRIPS: 'Seferler',
  OPERATOR: 'Firma',
  SEATS: 'Koltuk',
  PASSENGER: 'Yolcu',
  PAYMENT: 'Ödeme',
  BANK_SELECT: 'Doğrulama',
  BANK_IMPORT: 'Doğrulama',
  SMS1: 'Kod',
  SMS2: 'Kod',
  THREEDS: '3D Secure',
};

export function stepTitle(step: Step): string | undefined {
  return STEP_TITLES[step];
}
