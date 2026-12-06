import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
import { routes } from './config/routes';
import { App } from './web/App';

// Two pages only, so no router library: the path decides. The demo is a separate chunk.
const DemoApp = lazy(() => import('./demo/DemoApp').then((m) => ({ default: m.DemoApp })));
const path = location.pathname.replace(/\/+$/, '');
const isDemo = path === routes.demo;
const DonorApp = lazy(() => import('./live/DonorApp').then((m) => ({ default: m.DonorApp })));
const AdminApp = lazy(() => import('./live/AdminApp').then((m) => ({ default: m.AdminApp })));

// Offline page, static-file cache and push alerts. Built app only, so dev never serves a stale file.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => {}); });
}

const Privacy = lazy(() => import('./web/Privacy').then((m) => ({ default: m.Privacy })));

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root');
createRoot(root).render(
  <StrictMode>
    {isDemo || path === '/app' || path === '/admin' || path === routes.privacy ? (
      <Suspense fallback={<p className="p-6">Loading…</p>}>
        {isDemo ? <DemoApp /> : path === '/app' ? <DonorApp /> : path === routes.privacy ? <Privacy /> : <AdminApp />}
      </Suspense>
    ) : (
      <App />
    )}
  </StrictMode>,
);
