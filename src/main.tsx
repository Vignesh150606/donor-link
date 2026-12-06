import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
import { routes } from './config/routes';
import { App } from './web/App';

// Two pages only, so no router library: the path decides. The demo is a separate chunk.
const DemoApp = lazy(() => import('./demo/DemoApp').then((m) => ({ default: m.DemoApp })));
const isDemo = location.pathname.replace(/\/+$/, '') === routes.demo;

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root');
createRoot(root).render(
  <StrictMode>
    {isDemo ? (
      <Suspense fallback={<p className="p-6">Loading the demo…</p>}>
        <DemoApp />
      </Suspense>
    ) : (
      <App />
    )}
  </StrictMode>,
);
