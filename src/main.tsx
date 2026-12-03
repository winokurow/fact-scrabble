import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './ui/App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Root element #root not found');
}