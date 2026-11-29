'use client';

import { useCallback, useState } from 'react';
import { messages } from '@obilet/shared';
import { adminApi, AdminApiError } from '@/lib/admin';

export function LoginGate({ onSuccess }: { onSuccess: () => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [totp, setTotp] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = useCallback(
    async (event: React.FormEvent) => {
      event.preventDefault();
      setBusy(true);
      setError(null);
      try {
        await adminApi('/login', { method: 'POST', body: { email, password, totp } });
        onSuccess();
      } catch (err) {
        const isTotp = err instanceof AdminApiError && err.status === 401 && err.message.includes('Doğrulama');
        setError(isTotp ? messages.admin.totpInvalid : (err as Error).message);
      } finally {
        setBusy(false);
      }
    },
    [email, onSuccess, password, totp],
  );

  return (
    <div className="flex min-h-dvh items-center justify-center px-4 py-10">
      <form onSubmit={submit} className="panel-card w-full max-w-[380px] p-6" noValidate>
        <div className="mb-6 flex items-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-[10px] bg-[#d23b38] text-[15px] font-extrabold text-white">
            o
          </span>
          <div>
            <div className="text-[13px] font-extrabold tracking-[0.6px] text-white">
              {messages.admin.brand}
            </div>
            <div className="text-[11px] text-[#8b9aab]">{messages.admin.loginSubtitle}</div>
          </div>
        </div>

        <label className="mb-1 block text-[11.5px] text-[#8b9aab]" htmlFor="login-email">
          {messages.admin.email}
        </label>
        <input
          id="login-email"
          className="panel-input mb-3"
          type="email"
          autoComplete="username"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
        />

        <label className="mb-1 block text-[11.5px] text-[#8b9aab]" htmlFor="login-password">
          {messages.admin.password}
        </label>
        <input
          id="login-password"
          className="panel-input mb-3"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          required
        />

        <label className="mb-1 block text-[11.5px] text-[#8b9aab]" htmlFor="login-totp">
          {messages.admin.totp}
        </label>
        <input
          id="login-totp"
          className="panel-input mb-4 panel-mono tracking-[4px]"
          inputMode="numeric"
          maxLength={6}
          placeholder="000000"
          value={totp}
          onChange={(event) => setTotp(event.target.value.replace(/\D/g, '').slice(0, 6))}
          required
        />

        {error && (
          <div className="mb-3 rounded-[8px] border border-[#7a2b2b] bg-[#3a1a1a] px-3 py-2 text-[12px] text-[#ef8b8b]">
            {error}
          </div>
        )}

        <button type="submit" className="panel-btn panel-btn--accent w-full" disabled={busy}>
          {busy ? messages.common.loading : messages.admin.login}
        </button>
      </form>
    </div>
  );
}
