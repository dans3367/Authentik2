import { createRoot } from 'react-dom/client';
import './index.css';
import { PublicForm } from './pages/public-form';

// Keep the authenticated app, its session and its router out of the frame.
const root = document.getElementById('form-embed')!;
// The standalone forms build also serves public links without the dashboard.
const standalone = /^\/form\/([0-9a-f-]{36})\/?$/i.exec(location.pathname)?.[1];
if (standalone) createRoot(root).render(<PublicForm formId={standalone} />);
const id = /^\/embed\/forms\/([0-9a-f-]{36})\/?$/i.exec(location.pathname)?.[1];
if (id) {
  createRoot(root).render(<PublicForm formId={id} embedded />);

  // The document's frame-ancestors policy admits only the configured websites.
  // Give the direct parent the rendered height only, on its dedicated port.
  function connect(event: MessageEvent) {
    if (event.source !== parent || event.data !== 'form:resize' || !event.ports[0]) return;
    window.removeEventListener('message', connect);
    const port = event.ports[0];
    new ResizeObserver(() => port.postMessage(Math.ceil(root.getBoundingClientRect().height))).observe(root);
  }
  window.addEventListener('message', connect);
}
