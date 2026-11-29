import { LandingView } from '@/components/LandingView';
import { FunnelProvider } from '@/components/FunnelProvider';

export default function HomePage() {
  return (
    <FunnelProvider>
      <div className="ob-app">
        <LandingView />
      </div>
    </FunnelProvider>
  );
}
