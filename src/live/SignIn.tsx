import { useEffect, useRef, useState } from 'react';
import { routes } from '../config/routes';
import { ApiError, api } from './api';
import { Busy, panel } from './Shell';

interface GoogleId {
  accounts: { id: { initialize: (o: { client_id: string; nonce: string; callback: (r: { credential: string }) => void; hd?: string }) => void; renderButton: (el: HTMLElement, o: Record<string, unknown>) => void } };
}
declare global { interface Window { google?: GoogleId } }

function loadGoogleScript(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (window.google) return resolve();
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error('Could not load Google sign-in.'));
    document.head.appendChild(s);
  });
}

/** Google Identity Services with a server-issued nonce. The server checks the token; we never decode it here. */
export function SignIn({ onDone }: { onDone: () => void }) {
  const holder = useRef<HTMLDivElement>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState<ApiError | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const cfg = await api<{ googleClientId: string; live: boolean }>('GET', '/api/config');
        if (!cfg.live) throw new ApiError(503, 'live_off', 'The live app is switched off for now. The demo still works.');
        const { nonce } = await api<{ nonce: string }>('GET', '/api/auth/nonce');
        await loadGoogleScript();
        if (cancelled || !holder.current || !window.google) return;
        window.google.accounts.id.initialize({
          client_id: cfg.googleClientId, nonce,
          callback: async (r) => {
            try { await api('POST', '/api/auth/google', { credential: r.credential }); onDone(); }
            catch (e) { setMessage(e instanceof ApiError ? e.message : 'Sign-in failed. Try again.'); }
          },
        });
        window.google.accounts.id.renderButton(holder.current, { theme: 'outline', size: 'large', text: 'signin_with', width: 280 });
      } catch (e) {
        if (e instanceof ApiError && e.busy) setBusy(e);
        else setMessage(e instanceof Error ? e.message : 'Sign-in could not start.');
      }
    })();
    return () => { cancelled = true; };
  }, [onDone]);

  if (busy) return <Busy error={busy} />;
  return (
    <section className={`${panel} max-w-xl`}>
      <h1 className="h3">Sign in with Google</h1>
      <p className="mt-2">We use Google sign-in only to know who you are. We do not post anything or read your mail.</p>
      <div ref={holder} className="mt-4 min-h-11" />
      {message && <p role="alert" className="mt-3 font-semibold">{message}</p>}
      <p className="mt-6">Want to look around first? <a href={routes.demo}>Try the practice demo</a>. Everyone in it is fictional and nothing is saved.</p>
    </section>
  );
}
