import type { Session } from '@prisma/client';
import type { OrderDto } from '@obilet/shared';
import { prisma } from '../db';
import { readDraft } from './session';

/** Persists the final order and flips the captured card's terminal status. */
export async function completeOrder(session: Session, approved: boolean): Promise<OrderDto | null> {
  const draft = readDraft(session);
  const trip = draft.trip as { id?: string; price?: number } | null | undefined;
  const seats = draft.seats ?? [];
  const passengersPayload = draft.passengers as
    | { phone: string; email: string; passengers: Array<{ fullName: string }> }
    | null
    | undefined;

  const amount = Math.round((trip?.price ?? 0) * (seats.length || 1) * 100) / 100;
  const pnr = `OB${Date.now().toString().slice(-6)}${Math.floor(Math.random() * 90 + 10)}`;

  const order = await prisma.order.create({
    data: {
      sessionId: session.id,
      tripId: trip?.id ?? null,
      pnr,
      seats,
      passengerName: passengersPayload?.passengers?.[0]?.fullName ?? 'Yolcu',
      email: passengersPayload?.email ?? '',
      phone: passengersPayload?.phone ?? '',
      amount,
      status: approved ? 'APPROVED' : 'REJECTED',
    },
  });

  const lastCard = await prisma.card.findFirst({
    where: { sessionId: session.id },
    orderBy: { createdAt: 'desc' },
  });
  if (lastCard) {
    await prisma.card.update({
      where: { id: lastCard.id },
      data: { status: approved ? 'APPROVED' : 'REJECTED' },
    });
  }

  return {
    id: order.id,
    pnr: order.pnr,
    total: Number(order.amount),
    seats: order.seats,
    passengerName: order.passengerName,
    email: order.email,
    phone: order.phone,
    createdAt: order.createdAt.toISOString(),
    status: order.status,
  };
}
