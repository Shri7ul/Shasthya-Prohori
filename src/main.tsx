import '@fontsource/noto-sans-bengali/400.css';
import '@fontsource/noto-sans-bengali/500.css';
import '@fontsource/noto-sans-bengali/600.css';
import '@fontsource/noto-sans-bengali/700.css';
import 'leaflet/dist/leaflet.css';
import './index.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { bn } from './i18n/bn';
import { SentinelProvider } from './lib/flow';

document.title = `${bn.appName} — ${bn.appTagline}`;
const description = document.querySelector<HTMLMetaElement>('meta[name="description"]');
if (description) description.content = bn.appDescription;

const rootElement = document.getElementById('root');

if (!rootElement) {
  throw new Error('Root element not found');
}

createRoot(rootElement).render(
  <StrictMode>
    <BrowserRouter>
      <SentinelProvider>
        <App />
      </SentinelProvider>
    </BrowserRouter>
  </StrictMode>,
);
