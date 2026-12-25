import type { RequestHandler, Response } from 'express';
import { parseStoredEmbedOrigins } from '@shared/formEmbed';

// Published snippets pin these exact bytes. Ship future changes at a new versioned URL.
export const embedScript = `(function () {
  'use strict';
  const script = document.currentScript;
  const id = script && script.dataset.formId;
  if (!id || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id)) return;

  const origin = new URL(script.src).origin;
  const frame = document.createElement('iframe');
  frame.title = 'Online form';
  frame.src = origin + '/embed/forms/' + id;
  frame.referrerPolicy = 'no-referrer';
  frame.setAttribute('sandbox', 'allow-scripts allow-forms allow-same-origin');
  frame.style.display = 'block';
  frame.style.width = '100%';
  frame.style.border = '0';
  frame.height = '600';
  frame.addEventListener('load', function () {
    const channel = new MessageChannel();
    channel.port1.onmessage = function (event) {
      if (Number.isSafeInteger(event.data) && event.data > 0) {
        frame.height = String(Math.min(20000, Math.max(160, event.data)));
      }
    };
    frame.contentWindow.postMessage('form:resize', origin, [channel.port2]);
  });
  if (document.head.contains(script)) {
    if (document.body) document.body.append(frame);
    else document.addEventListener('DOMContentLoaded', () => document.body.append(frame), { once: true });
  } else {
    script.replaceWith(frame);
  }
})();`;

export const serveEmbedScript: RequestHandler = (_req, res) => {
  // Only this static, integrity-pinned script needs anonymous cross-origin access.
  res.removeHeader('Access-Control-Allow-Credentials');
  res.set({
    'Access-Control-Allow-Origin': '*',
    'Cross-Origin-Resource-Policy': 'cross-origin',
    'Cache-Control': 'public, max-age=86400',
    'X-Content-Type-Options': 'nosniff',
  }).type('application/javascript').send(embedScript);
};

export function allowFormFrame(res: Response, values: unknown) {
  const origins = parseStoredEmbedOrigins(values);
  if (!origins?.length) return false;
  const directives = String(res.getHeader('Content-Security-Policy') || '').split(';')
    .filter(d => d.trim() && !/^\s*frame-ancestors\b/i.test(d));
  directives.push('frame-ancestors ' + origins.join(' '));
  res.set({
    'Content-Security-Policy': directives.join(';'),
    'Cache-Control': 'no-store',
    'X-Robots-Tag': 'noindex',
    'Referrer-Policy': 'no-referrer',
  });
  res.removeHeader('X-Frame-Options');
  return true;
}
