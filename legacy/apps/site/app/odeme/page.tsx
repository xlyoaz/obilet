import { FunnelProvider } from '@/components/FunnelProvider';
import { PaymentView } from '@/components/PaymentView';

export const metadata = {
  title: 'Ödeme - obilet.com',
};

export default function PaymentPage() {
  return (
    <FunnelProvider>
      <div className="ob-app">
        <PaymentView />
      </div>
    </FunnelProvider>
  );
}
