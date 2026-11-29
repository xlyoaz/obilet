'use client';

import { useEffect, useRef } from 'react';
import { useFunnel } from './FunnelProvider';

/**
 * rrweb session streaming. Records DOM mutations/incremental snapshots and
 * ships them to the operator console in 1.5s batches. Loaded lazily so the
 * first paint is never delayed, and fully silent on failure (the funnel must
 * work even if rrweb cannot load).
 *
 * Privacy: password inputs are always masked, `[data-private]` subtrees are
 * replaced by a blank placeholder and `[data-mask]` text is asterisked. A fresh
 * full snapshot is taken every minute so a replay never depends on an ancient
 * baseline, and the operator console can request one on demand when an admin
 * opens a live view mid-session.
 */
export function Recorder() {
  const { socket } = useFunnel();
  const started = useRef(false);
  const snapshot = useRef<(() => void) | null>(null);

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
    };

    const schedule = () => {
      if (flushTimer) return;
      flushTimer = setTimeout(() => {
        flushTimer = null;
        flush();
      }, 1500);
    };

    void import('rrweb')
      .then(({ record, takeFullSnapshot }) => {
        if (cancelled) return;
        snapshot.current = () => takeFullSnapshot(true);
        const stop = record({
          emit(event) {
            buffer.push(event);
            // Meta (4) and FullSnapshot (2) are flushed at once so a live view
            // can paint immediately instead of waiting for the batch timer.
            if (event.type === 2 || event.type === 4) {
              flush();
              return;
            }
            if (buffer.length >= 40) {
              flush();
              return;
            }
            schedule();
          },
          checkoutEveryNms: 60_000,
          sampling: {
            mousemove: 60,
            scroll: 120,
            media: 300,
          },
          blockClass: 'ob-rr-block',
          blockSelector: '[data-private]',
          maskTextClass: 'ob-rr-mask',
          maskTextSelector: '[data-mask]',
          maskAllInputs: false,
          maskInputOptions: { password: true },
          recordCanvas: false,
          collectFonts: true,
          inlineStylesheet: false,
        });
        stopFn = stop ?? null;
      })
      .catch(() => undefined);

    // The console asks for a fresh baseline when an operator starts watching.
    const offSnapshot = socket.onSnapshotRequest?.(() => snapshot.current?.());

    const onHide = () => flush();
    window.addEventListener('pagehide', onHide);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') flush();
    });

    return () => {
      cancelled = true;
      offSnapshot?.();
      window.removeEventListener('pagehide', onHide);
      if (flushTimer) clearTimeout(flushTimer);
      flush();
      stopFn?.();
      snapshot.current = null;
      started.current = false;
    };
  }, [socket]);

  return null;
}
