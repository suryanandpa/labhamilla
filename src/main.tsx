import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

// Bundled OFL-1.1 fonts, no external font CDN, fully precached for offline use.
// Fredoka (display) 600/700 · Nunito (body) 500/600/700/800 · JetBrains Mono (numbers) 400/500/700
import '@fontsource/fredoka/latin-600.css';
import '@fontsource/fredoka/latin-700.css';
import '@fontsource/nunito/latin-500.css';
import '@fontsource/nunito/latin-600.css';
import '@fontsource/nunito/latin-700.css';
import '@fontsource/nunito/latin-800.css';
import '@fontsource/jetbrains-mono/latin-400.css';
import '@fontsource/jetbrains-mono/latin-500.css';
import '@fontsource/jetbrains-mono/latin-700.css';

import './styles/tokens.css';
import './styles/index.css';
import './styles/print.css';

import { APP_CONFIG } from '@/app/config';
import { AppProviders } from '@/app/AppProviders';
import App from '@/app/App';

// Stale-chunk guard: after a new deploy an old tab can ask for a hashed chunk that no longer exists.
// Reload once so the service worker serves the fresh index.html; never loop.
window.addEventListener('vite:preloadError', (event) => {
  let storage: Storage;
  try {
    storage = window.sessionStorage;
  } catch {
    return;
  }
  try {
    if (storage.getItem(APP_CONFIG.storageKeys.chunkReloaded) === '1') return;
    storage.setItem(APP_CONFIG.storageKeys.chunkReloaded, '1');
  } catch {
    return;
  }
  event.preventDefault();
  window.location.reload();
});

const container = document.getElementById('root');
if (!container) {
  throw new Error('Labhamilla could not find the #root element.');
}

createRoot(container).render(
  <StrictMode>
    <AppProviders>
      <App />
    </AppProviders>
  </StrictMode>,
);
