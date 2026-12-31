import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { registerServiceWorker } from './services/push';
import './index.css';

// Drop caches from older schema versions to free storage.
for (const key of [
  'koma:media-cache:v1',
  'koma:media-cache:v2',
  'koma:media-cache:v3',
  'koma:media-cache:v4',
  'koma:media-cache:v5',
  'koma:list-cache:v1',
  'koma:list-cache:v2',
  'koma:list-cache:v3',
]) {
  try {
    localStorage.removeItem(key);
  } catch {
    /* ignore */
  }
}

if (import.meta.env.PROD) {
  void registerServiceWorker().catch(() => undefined);
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>
);
