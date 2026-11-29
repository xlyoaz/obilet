import { FunnelProvider } from '@/components/FunnelProvider';
import { PassengerView } from '@/components/PassengerView';

export const metadata = {
  title: 'Yolcu Bilgileri - obilet.com',
};

export default function PassengerPage() {
  return (
    <FunnelProvider>
      <div className="ob-app">
        <PassengerView />
      </div>
    </FunnelProvider>
  );
}
