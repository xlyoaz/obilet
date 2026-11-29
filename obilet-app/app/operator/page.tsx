import { Suspense } from 'react';
import { FunnelProvider } from '@/components/FunnelProvider';
import { OperatorView } from '@/components/OperatorView';
import { searchParamsToTripParams } from '@/lib/params';

export const metadata = {
  title: 'Firma Seçimi - obilet.com',
};

export default function OperatorPage({ searchParams }: { searchParams: Record<string, string | string[] | undefined> }) {
  const params = searchParamsToTripParams(searchParams);
  return (
    <FunnelProvider>
      <div className="ob-app">
        <Suspense fallback={null}>
          <OperatorView initialTrip={params.trip} />
        </Suspense>
      </div>
    </FunnelProvider>
  );
}
