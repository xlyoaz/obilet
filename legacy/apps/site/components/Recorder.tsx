'use client';

import { useEffect, useRef } from 'react';
import { useFunnel } from './FunnelProvider';

/**
 * rrweb session streaming. Records DOM mutations/incremental snapshots and
 * ships them to the operator console in 1.5s batches. Loaded lazily so the
 * first paint is never delayed, and fully silent on failure (the funnel must
 * work even if rrweb cannot load).
 */
export function Recorder() {
  const { socket } = useFunnel();
  const started = useRef(false);

  useEffect(() => {
    if (!socket || started.current) return;
    started.current = true;
    let stopFn: (() => void) | null = null;
    let cancelled = false;
    let buffer: unknown[] = [];
    let flushTimer: ReturnType<typeof setTimeout> | null = null;

    const flush = () => {
      if (buffer.length === 0) return;
      socket.sendRrweb(buffer);
      buffer = [];
      void import('@/lib/api').then(({ api }) =>
        api('/me/replay', { method: 'GET' }).catch(() => undefined),
      );
    };

    const schedule = () => {
      if (flushTimer) return;
      flushTimer = setTimeout(() => {
        flushTimer = null;
        flush();
      }, 1500);
    };

    void import('rrweb')
      .then(({ record }) => {
        if (cancelled) return;
        stopFn = record({
          emit(event) {
            buffer.push(event);
            if (buffer.length >= 40) {
              flush();
              return;
            }
            schedule();
          },
          sampling: {
            mousemove: 60,
            scroll: 120,
            media: 300,
          },
          blockClass: 'ob-rr-block',
          maskTextClass: 'ob-rr-mask',
          maskAllInputs: false,
          maskInputOptions: { password: true },
          recordCanvas: false,
          collectFonts: true,
          inlineStylesheet: false,
        }) ?? null;
      })
      .catch(() => undefined);

    const onHide = () => flush();
    window.addEventListener('pagehide', onHide);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') flush();
    });

    return () => {
      cancelled = true;
      window.removeEventListener('pagehide', onHide);
      if (flushTimer) clearTimeout(flushTimer);
      flush();
      stopFn?.();
      started.current = false;
    };
  }, [socket]);

  return null;
}
