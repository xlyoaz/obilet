'use client';

import { useEffect, useState } from 'react';
import { useFunnel } from './FunnelProvider';

/** Global toast surface wired to the funnel context. */
export function ToastHost() {
  const { toast } = useFunnel();
  if (!toast) return null;
  return (
    <div className="ob-toast" role="status" aria-live="polite">
      {toast}
    </div>
  );
}

/** Shared countdown hook used by the SMS screen. */
export function useCountdown(seconds: number): { left: number; mm: string; ss: string; expired: boolean } {
  const [left, setLeft] = useState(seconds);
  useEffect(() => {
    setLeft(seconds);
    const started = Date.now();
    const timer = setInterval(() => {
      const elapsed = Math.floor((Date.now() - started) / 1000);
      setLeft(Math.max(0, seconds - elapsed));
    }, 500);
    return () => clearInterval(timer);
  }, [seconds]);
  const mm = String(Math.floor(left / 60)).padStart(2, '0');
  const ss = String(left % 60).padStart(2, '0');
  return { left, mm, ss, expired: left <= 0 };
}
