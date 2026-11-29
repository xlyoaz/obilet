import { FunnelProvider } from '@/components/FunnelProvider';
import { ConfirmationView } from '@/components/ConfirmationView';

export const metadata = {
  title: 'Biletiniz Alınmıştır - obilet.com',
};

export default function ConfirmationPage() {
  return (
    <FunnelProvider>
      <div className="ob-app">
        <ConfirmationView />
      </div>
    </FunnelProvider>
  );
}
