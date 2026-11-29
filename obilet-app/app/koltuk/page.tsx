import { FunnelProvider } from '@/components/FunnelProvider';
import { SeatsView } from '@/components/SeatsView';

export const metadata = {
  title: 'Koltuk Seçimi - obilet.com',
};

export default function SeatsPage() {
  return (
    <FunnelProvider>
      <div className="ob-app">
        <SeatsView />
      </div>
    </FunnelProvider>
  );
}
