import { Suspense } from 'react';
import { searchParamsToTripParams } from '@/lib/params';
import { FunnelProvider } from '@/components/FunnelProvider';
import { TripsView } from '@/components/TripsView';

export const metadata = {
  title: 'Otobüs Seferleri - obilet.com',
};

export default function TripsPage({ searchParams }: { searchParams: Record<string, string | string[] | undefined> }) {
  const params = searchParamsToTripParams(searchParams);
  return (
    <FunnelProvider>
      <div className="ob-app">
        <Suspense fallback={null}>
          <TripsView
            initialOrigin={params.originId}
            initialDestination={params.destinationId}
            initialDate={params.date}
          />
        </Suspense>
      </div>
    </FunnelProvider>
  );
}
