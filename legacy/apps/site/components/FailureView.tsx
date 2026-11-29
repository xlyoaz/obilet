'use client';

import { useRouter } from 'next/navigation';
import { messages, type Step } from '@obilet/shared';
import { useFunnel } from '@/components/FunnelProvider';
import { SiteHeader } from '@/components/SiteHeader';
import { ToastHost } from '@/components/ToastHost';

export function FailureView() {
  const router = useRouter();
  const { state } = useFunnel();
  const abandoned = state?.session.step === 'ABANDONED';
  const copy = abandoned ? messages.abandoned : messages.failed;

  return (
    <>
      <SiteHeader />
      <main className="ob-fail">
        <div className="ob-fail__icon" aria-hidden="true">
          {abandoned ? '⏱' : '!'}
        </div>
        <h1 className="ob-fail__title">{copy.title}</h1>
        <p className="ob-fail__body">{copy.body}</p>

        <button type="button" className="ob-btn-primary" onClick={() => router.push('/odeme')}>
          {messages.failed.retry}
        </button>
        <button
          type="button"
          className="ob-btn-ghost"
          style={{ marginTop: 10, width: '100%' }}
          onClick={() => router.push('/')}
        >
          {messages.failed.home}
        </button>
      </main>
      <ToastHost />
    </>
  );
}
