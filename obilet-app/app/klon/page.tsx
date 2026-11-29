import { LandingView } from '@/components/LandingView';
import { FunnelProvider } from '@/components/FunnelProvider';

export default function KlonHomePage() {
  return (
    <FunnelProvider>
      <div className="ob-app ob-app--home ob-app--klon">
        <LandingView />
      </div>
    </FunnelProvider>
  );
}
