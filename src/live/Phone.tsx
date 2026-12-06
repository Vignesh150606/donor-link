import { useEffect, useState } from 'react';
import { ApiError, api } from './api';

// Turning on notifications for this phone, and installing the app. The server only ever sends a kind code.
interface InstallEvent extends Event { prompt: () => Promise<void> }

const keyBytes = (b64: string): Uint8Array<ArrayBuffer> => {
  const p = b64.replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(p + '='.repeat((4 - (p.length % 4)) % 4)), (c) => c.charCodeAt(0));
};

const isIphone = /iPhone|iPad|iPod/.test(navigator.userAgent);
const installed = window.matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true;

export function Phone({ publicKey, consent }: { publicKey: string | null; consent: boolean }) {
  const supported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && import.meta.env.PROD;
  const [on, setOn] = useState<boolean | null>(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [installEvent, setInstallEvent] = useState<InstallEvent | null>(null);

  useEffect(() => {
    const h = (e: Event) => { e.preventDefault(); setInstallEvent(e as InstallEvent); };
    window.addEventListener('beforeinstallprompt', h);
    return () => window.removeEventListener('beforeinstallprompt', h);
  }, []);

  useEffect(() => {
    if (!supported) return;
    navigator.serviceWorker.ready.then((r) => r.pushManager.getSubscription()).then((s) => setOn(s !== null)).catch(() => setOn(false));
  }, [supported]);

  async function turnOn() {
    if (!publicKey) return;
    setBusy(true); setMsg('');
    try {
      if ((await Notification.requestPermission()) !== 'granted') { setMsg('Notifications are blocked for this site. Allow them in your browser settings, then try again.'); return; }
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) });
      const j = sub.toJSON();
      await api('POST', '/api/push/subscribe', { endpoint: j.endpoint, keys: j.keys });
      setOn(true); setMsg('Done. This phone will get a short alert when a request needs you.');
    } catch (e) {
      setMsg(e instanceof ApiError ? e.message : 'Could not turn on notifications on this phone.');
    } finally { setBusy(false); }
  }

  async function turnOff() {
    setBusy(true); setMsg('');
    try {
      const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
      if (sub) { await api('POST', '/api/push/unsubscribe', { endpoint: sub.endpoint }); await sub.unsubscribe(); }
      setOn(false); setMsg('Notifications are off on this phone. Requests still appear on this page.');
    } catch { setMsg('Could not turn off notifications. Try again.'); } finally { setBusy(false); }
  }

  return (
    <div className="mt-4 rounded-[12px] border-2 border-charcoal bg-paper p-3">
      <h3 className="font-semibold">Alerts on this phone</h3>
      {!publicKey && <p className="mt-1 text-sm">Phone alerts are not set up yet. Requests still show on this page.</p>}
      {publicKey && !consent && <p className="mt-1 text-sm">Tick “Send me notifications” above first.</p>}
      {publicKey && consent && isIphone && !installed && (
        <p className="mt-1 text-sm">On iPhone, alerts work only after you add DonorLink to your Home Screen: tap Share, then Add to Home Screen. Open it from there and come back to this page.</p>
      )}
      {publicKey && consent && !(isIphone && !installed) && !supported && <p className="mt-1 text-sm">This browser cannot show alerts here. Requests still show on this page.</p>}
      {publicKey && consent && supported && !(isIphone && !installed) && (
        <p className="mt-2">
          {on
            ? <button type="button" className="btn btn-quiet" disabled={busy} onClick={turnOff}>Turn off alerts on this phone</button>
            : <button type="button" className="btn btn-primary" disabled={busy || on === null} onClick={turnOn}>Turn on alerts on this phone</button>}
        </p>
      )}
      {installEvent && !installed && <p className="mt-2"><button type="button" className="btn btn-quiet" onClick={() => installEvent.prompt()}>Install the DonorLink app</button></p>}
      {msg && <p role="status" className="mt-2 text-sm font-semibold">{msg}</p>}
    </div>
  );
}
