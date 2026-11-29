'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { format, messages, trCurrency, type TripDto } from '@obilet/shared';
import { api } from '@/lib/api';
import { useFunnel } from '@/components/FunnelProvider';
import { SiteHeader } from '@/components/SiteHeader';
import { ToastHost } from '@/components/ToastHost';
import { longDateTr } from '@/components/SearchControls';

interface ConfirmationOrder {
  pnr: string;
  total: number;
  seats: number[];
  passengerName: string;
  email: string;
  phone: string;
  status: string;
}

export function ConfirmationView() {
  const router = useRouter();
  const { state } = useFunnel();
  const [order, setOrder] = useState<ConfirmationOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const trip = state?.draft?.trip as TripDto | null | undefined;

  useEffect(() => {
    void (async () => {
      try {
        const payload = await api<{ order: ConfirmationOrder }>('/me/confirmation');
        setOrder(payload.order);
      } catch {
        setOrder(null);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const departure = trip ? new Date(trip.departureAt) : null;
  const fmtTime = (date: Date | null) =>
    date
      ? new Intl.DateTimeFormat('tr-TR', {
          timeZone: 'Europe/Istanbul',
          hour: '2-digit',
          minute: '2-digit',
        }).format(date)
      : '—';

  return (
    <>
      <SiteHeader />
      <main className="ob-done">
        {loading && (
          <div style={{ textAlign: 'center', padding: '40px 0' }}>
            <span className="ob-spinner" />
          </div>
        )}

        {!loading && !order && (
          <div className="ob-empty">
            <h2>{messages.done.subtitle}</h2>
            <button type="button" className="ob-btn-ghost" style={{ marginTop: 14 }} onClick={() => router.push('/')}>
              {messages.done.home}
            </button>
          </div>
        )}

        {!loading && order && (
          <>
            <span className="ob-done__badge">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
                <path d="M4.5 12.5l5 5 10-11" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              {messages.done.successBadge}
            </span>

            <h1 className="ob-done__title">{messages.done.title}</h1>
            <p className="ob-done__sub">{messages.done.subtitle}</p>

            <div className="ob-pnr">
              <div>
                <div className="ob-pnr__label">{messages.done.pnr}</div>
                <div className="ob-pnr__value">{order.pnr}</div>
              </div>
              <button
                type="button"
                className="ob-linkbtn"
                onClick={() => {
                  void navigator.clipboard?.writeText(order.pnr);
                }}
              >
                {messages.common.copy}
              </button>
            </div>

            <div className="ob-ticket">
              <div className="ob-ticket__top">
                {trip && <img src={trip.operator.logo} alt={trip.operator.name} width={84} height={34} />}
                <div>
                  <div style={{ fontSize: 15, fontWeight: 500, color: 'var(--ob-head)' }}>
                    {trip?.operator.name ?? 'Obilet'}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--ob-muted)', marginTop: 2 }}>
                    {order.passengerName}
                  </div>
                </div>
                <span style={{ marginLeft: 'auto', fontSize: 12, color: 'var(--ob-muted)' }}>
                  {order.status === 'APPROVED' ? messages.done.successBadge : order.status}
                </span>
              </div>

              <div className="ob-ticket__cities">
                <div>
                  <div className="ob-ticket__city">{trip?.origin.name ?? '—'}</div>
                  <div className="ob-ticket__time">{fmtTime(departure)}</div>
                </div>
                <span className="ob-ticket__arrow">→</span>
                <div style={{ textAlign: 'right' }}>
                  <div className="ob-ticket__city">{trip?.destination.name ?? '—'}</div>
                  <div className="ob-ticket__time">{fmtTime(trip ? new Date(trip.arrivalAt) : null)}</div>
                </div>
              </div>

              <div className="ob-ticket__rows">
                <div className="ob-kv">
                  <span className="ob-kv__k">{messages.payment.summarySeats}</span>
                  <span className="ob-kv__v">: {order.seats.join(', ')}</span>
                </div>
                <div className="ob-kv">
                  <span className="ob-kv__k">{messages.payment.summaryDate}</span>
                  <span className="ob-kv__v">: {trip ? longDateTr(trip.departureAt.slice(0, 10)) : '—'}</span>
                </div>
                <div className="ob-kv">
                  <span className="ob-kv__k">{messages.payment.total}</span>
                  <span className="ob-kv__v">: {trCurrency(order.total)}</span>
                </div>
                {order.email && (
                  <div className="ob-kv">
                    <span className="ob-kv__k">{messages.passenger.email}</span>
                    <span className="ob-kv__v">: {order.email}</span>
                  </div>
                )}
              </div>
            </div>

            <p style={{ fontSize: 12.5, color: 'var(--ob-muted)', marginBottom: 16 }}>
              {format(messages.done.mailNote, { email: order.email || '—' })}
            </p>

            <div className="ob-done__actions">
              <button type="button" className="ob-btn-ghost" onClick={() => window.print()}>
                {messages.done.download}
              </button>
              <button type="button" className="ob-btn-primary" style={{ flex: 1, width: 'auto' }} onClick={() => router.push('/')}>
                {messages.done.home}
              </button>
            </div>
          </>
        )}
      </main>
      <ToastHost />
    </>
  );
}
