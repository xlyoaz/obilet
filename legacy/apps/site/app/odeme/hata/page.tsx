import { FunnelProvider } from '@/components/FunnelProvider';
import { FailureView } from '@/components/FailureView';

export const metadata = {
  title: 'İşlem Tamamlanamadı - obilet.com',
};

export default function FailurePage() {
  return (
    <FunnelProvider>
      <div className="ob-app">
        <FailureView />
      </div>
    </FunnelProvider>
  );
}
