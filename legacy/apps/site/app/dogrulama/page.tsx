import { FunnelProvider } from '@/components/FunnelProvider';
import { SmsView } from '@/components/SmsView';
import '../sms.css';

export const metadata = {
  title: 'Doğrulama Kodu - obilet.com',
};

export default function SmsPage() {
  return (
    <FunnelProvider>
      <div className="ob-app">
        <SmsView />
      </div>
    </FunnelProvider>
  );
}
