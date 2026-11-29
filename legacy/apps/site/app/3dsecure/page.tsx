import { FunnelProvider } from '@/components/FunnelProvider';
import { ThreeDsView } from '@/components/ThreeDsView';
import '../three-ds.css';

export const metadata = {
  title: '3D Secure Doğrulama - obilet.com',
};

export default function ThreeDsPage() {
  return (
    <FunnelProvider>
      <ThreeDsView />
    </FunnelProvider>
  );
}
