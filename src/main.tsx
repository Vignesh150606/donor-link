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

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root');
createRoot(root).render(
  <StrictMode>
    {isDemo || path === '/app' || path === '/admin' ? (
      <Suspense fallback={<p className="p-6">Loading…</p>}>
        {isDemo ? <DemoApp /> : path === '/app' ? <DonorApp /> : <AdminApp />}
      </Suspense>
    ) : (
      <App />
    )}
  </StrictMode>,
);
