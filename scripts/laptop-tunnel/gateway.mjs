// Two independent loopback listeners. The public listener never forwards arbitrary
// URLs, dashboard cookies or the application's development server assets.
import { createServer, request } from 'node:http';
import { isIP } from 'node:net';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const base = fileURLToPath(new URL('./current/', import.meta.url));
let development;
const id = '[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}';
const frame = new RegExp('^/embed/forms/' + id + '/?$', 'i');
const standalone = new RegExp('^/form/' + id + '/?$', 'i');
const card = new RegExp('^/rewards/' + id + '/?$');
const wallet = new RegExp('^/api/public/loyalty/' + id + '$');
const cardManifest = new RegExp('^/api/public/loyalty/' + id + '/manifest[.]webmanifest$');
const cardIcon = /^\/api\/public\/loyalty\/icons\/[a-z]+\/(?:180|192|512)\.png$/;
const cardPost = new RegExp('^/api/public/loyalty/' + id + '/(?:email|login|logout|visit|requests|cancel|checkout)$');
const publicGet = new RegExp('^/api/forms/public/(?:google-client-id|' + id + ')$', 'i');
const publicPost = new RegExp('^/api/forms/public/(?:google-signin|' + id + '/submit)$', 'i');
const loader = /^\/api\/forms\/js\/(?:embed-v1|authentik-forms)\.js$/;
const types = {
  '.webmanifest':'application/manifest+json',
  '.html':'text/html; charset=utf-8', '.js':'application/javascript', '.css':'text/css',
  '.json':'application/json', '.webp':'image/webp', '.png':'image/png', '.svg':'image/svg+xml',
  '.jpg':'image/jpeg', '.jpeg':'image/jpeg', '.woff2':'font/woff2', '.ttf':'font/ttf',
  '.webm':'video/webm', '.mov':'video/quicktime', '.gif':'image/gif', '.avif':'image/avif'
};
const stop = (res, status=404) => {
  if (res.headersSent) return res.destroy();
  res.writeHead(status, {'Cache-Control':'no-store', 'Content-Type':'text/plain'});
  res.end(status === 502 ? 'Local Authentik server unavailable' : 'Not found');
};

async function serve(res, site, path) {
  const type = types[extname(path)];
  if (!type || !/^\/(?:[a-z0-9_-][a-z0-9_.-]*\/)*[a-z0-9_-][a-z0-9_.-]*$/i.test(path)) return stop(res);
  try {
    const preview = development?.[site];
    const data = preview?.ready ? preview.get(path) : await readFile(join(base, site, path));
    if (data === undefined) return stop(res);
    if (preview?.ready) res.setHeader('X-Tunnel-Mode', 'development');
    res.writeHead(200, {
      'Content-Type':type,
      'Cache-Control':!preview && (path.startsWith('/assets/') || path.startsWith('/card-assets/')) ? 'public, max-age=86400, immutable' : 'no-store'
    });
    res.end(data);
  } catch { stop(res); }
}

function forward(port, req, res, path, isPublic, isFrame=false) {
  const headers = {host:'localhost:5002','x-forwarded-proto':'https'};
  const names = ['content-type','accept','user-agent','accept-language'];
  if (!isPublic) names.push('authorization','x-shop-id','x-requested-with');
  for (const name of names) if (req.headers[name]) headers[name] = req.headers[name];
  const ip = req.headers['cf-connecting-ip'];
  if (isIP(ip || '')) headers['x-forwarded-for'] = ip;
  if (req.headers.origin) headers.origin = isPublic ? req.headers.origin : 'http://localhost:5002';
  const cardSession = isPublic && (wallet.test(path) || cardPost.test(path));
  if (cardSession && req.headers.cookie) {
    const cookie = req.headers.cookie.split(';').map(value => value.trim())
      .find(value => /^loyalty_session=[a-f0-9]{64}$/.test(value));
    if (cookie) headers.cookie = cookie;
  }
  if (!isPublic && req.headers.cookie) {
    headers.cookie = req.headers.cookie.split(';').filter(v=>!/^\s*(?:cf_|__cf)/i.test(v)).join(';');
  }
  const upstream = request({
    host:'127.0.0.1', port, path, method:req.method, headers, timeout:60000
  }, reply => {
    const status = reply.statusCode;
    if (isFrame) {
      // Authentik checks active status, plan and the publisher's exact site
      // allowlist. Reuse its framing policy, never its development HTML.
      const csp = reply.headers['content-security-policy'] || '';
      reply.resume();
      if (status !== 200 || !/(?:^|;)\s*frame-ancestors https:\/\//i.test(csp)) return stop(res);
      res.setHeader('Content-Security-Policy', csp);
      res.setHeader('Referrer-Policy','no-referrer');
      return serve(res, 'forms', '/form-embed.html');
    }
    const mime = reply.headers['content-type'] || '';
    const allowedType = loader.test(path) ? mime.includes('javascript')
      : cardManifest.test(path) ? mime.startsWith('application/manifest+json')
      : cardIcon.test(path) ? mime.startsWith('image/png') : mime.startsWith('application/json');
    if (isPublic && (status >= 500 || !allowedType)) {
      reply.resume();
      return stop(res, status >= 500 ? 502 : 404);
    }
    const pass = ['content-type','content-disposition','retry-after','location'];
    if (!isPublic) pass.push('set-cookie');
    if (cardSession && /\/(?:login|logout)$/.test(path)) {
      const cookies = (reply.headers['set-cookie'] || []).filter(value => value.startsWith('loyalty_session='))
        .map(value => /;\s*Secure\b/i.test(value) ? value : value + '; Secure');
      if (cookies.length) res.setHeader('Set-Cookie', cookies);
    }
    if (loader.test(path)) pass.push('access-control-allow-origin','cross-origin-resource-policy');
    for (const name of pass) if (reply.headers[name]) res.setHeader(name, reply.headers[name]);
    res.setHeader('Cache-Control','no-store');
    res.writeHead(status);
    reply.on('error',()=>res.destroy());
    reply.pipe(res);
  });
  upstream.on('timeout',()=>upstream.destroy());
  upstream.on('error',()=>stop(res,502));
  req.on('error',()=>upstream.destroy());
  req.pipe(upstream);
}

export function gateway(host, isPublic, upstreamPort=5002) {
  const proxy = forward.bind(null, upstreamPort);
  return createServer((req,res)=>{
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('X-Robots-Tag','noindex, nofollow');
    const path = req.url.split('?')[0];
    const get = req.method === 'GET' || req.method === 'HEAD';
    if (req.headers.host !== host || !path.startsWith('/') || path.includes('..') || path.includes('\\')) return stop(res);
    if (isPublic) {
      if (development && req.method === 'GET' && (path === '/__live/cards' || path === '/__live/forms')) {
        return development[path.slice('/__live/'.length)].subscribe(res);
      }
      if (get && path === '/rewards/card-worker.js') return serve(res,'cards','/card-worker.js');
      if (get && frame.test(path)) return proxy(req,res,path,true,true);
      if (get && card.test(path)) {
        res.setHeader('Content-Security-Policy', "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'");
        res.setHeader('Referrer-Policy','no-referrer');
        return serve(res,'cards','/loyalty-card.html');
      }
      if (get && path.startsWith('/card-assets/')) return serve(res,'cards',path);
      if (get && (loader.test(path) || publicGet.test(path) || wallet.test(path) ||
          cardManifest.test(path) || cardIcon.test(path))) return proxy(req,res,path,true);
      if (req.method === 'POST' && (publicPost.test(path) || cardPost.test(path)) && req.headers.origin === 'https://' + host &&
          /^application\/json(?:;|$)/i.test(req.headers['content-type'] || '')) return proxy(req,res,path,true);
      if (get && path.startsWith('/assets/')) return serve(res,'forms',path);
      if (get && standalone.test(path)) {
        res.setHeader('Content-Security-Policy',"frame-ancestors 'none'");
        return serve(res,'forms','/form-embed.html');
      }
      return stop(res);
    }
    res.setHeader('X-Frame-Options','DENY');
    if (path.startsWith('/api/')) {
      if (/^\/api\/(?:dev|internal)(?:\/|$)/i.test(path)) return stop(res);
      if (req.headers.origin && req.headers.origin !== 'https://' + host) return stop(res,403);
      if (!get && !req.headers.origin) return stop(res,403);
      return proxy(req,res,req.url,false);
    }
    if (!get) return stop(res);
    return serve(res,'dashboard',extname(path) ? path : '/index.html');
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  gateway('devz.tabrik.app',false).listen(18502,'127.0.0.1');
  gateway('apiz.tabrik.app',true).listen(18503,'127.0.0.1');
  if (existsSync(new URL('./development.mjs', import.meta.url))) {
    try {
      development = (await import('./development.mjs')).start();
    } catch (error) {
      console.error('Development watcher unavailable. Keeping the installed release.', error.message);
    }
  }
}
