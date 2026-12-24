// Two independent loopback listeners. The public listener never forwards arbitrary
// URLs, dashboard cookies or the application's development server assets.
import { createServer, request } from 'node:http';
import { isIP } from 'node:net';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const base = fileURLToPath(new URL('./current/', import.meta.url));
const id = '[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}';
const frame = new RegExp('^/embed/forms/' + id + '/?$', 'i');
const standalone = new RegExp('^/form/' + id + '/?$', 'i');
const publicGet = new RegExp('^/api/forms/public/(?:google-client-id|' + id + ')$', 'i');
const publicPost = new RegExp('^/api/forms/public/(?:google-signin|' + id + '/submit)$', 'i');
const loader = /^\/api\/forms\/js\/(?:embed-v1|authentik-forms)\.js$/;
const types = {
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
    const data = await readFile(join(base, site, path));
    res.writeHead(200, {
      'Content-Type':type,
      'Cache-Control':path.startsWith('/assets/') ? 'public, max-age=86400, immutable' : 'no-store'
    });
    res.end(data);
  } catch { stop(res); }
}

function proxy(req, res, path, isPublic, isFrame=false) {
  const headers = {host:'localhost:5002','x-forwarded-proto':'https'};
  const names = ['content-type','accept','user-agent','accept-language'];
  if (!isPublic) names.push('authorization','x-shop-id','x-requested-with');
  for (const name of names) if (req.headers[name]) headers[name] = req.headers[name];
  const ip = req.headers['cf-connecting-ip'];
  if (isIP(ip || '')) headers['x-forwarded-for'] = ip;
  if (req.headers.origin) headers.origin = isPublic ? req.headers.origin : 'http://localhost:5002';
  if (!isPublic && req.headers.cookie) {
    headers.cookie = req.headers.cookie.split(';').filter(v=>!/^\s*(?:cf_|__cf)/i.test(v)).join(';');
  }
  const upstream = request({
    host:'127.0.0.1', port:5002, path, method:req.method, headers, timeout:60000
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
    if (isPublic && (status >= 500 || !(loader.test(path) ? mime.includes('javascript') : mime.includes('application/json')))) {
      reply.resume();
      return stop(res, status >= 500 ? 502 : 404);
    }
    const pass = ['content-type','content-disposition','retry-after','location'];
    if (!isPublic) pass.push('set-cookie');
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

function listen(host, port, isPublic) {
  createServer((req,res)=>{
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('X-Robots-Tag','noindex, nofollow');
    const path = req.url.split('?')[0];
    const get = req.method === 'GET' || req.method === 'HEAD';
    if (req.headers.host !== host || !path.startsWith('/') || path.includes('..') || path.includes('\\')) return stop(res);
    if (isPublic) {
      if (get && frame.test(path)) return proxy(req,res,path,true,true);
      if (get && (loader.test(path) || publicGet.test(path))) return proxy(req,res,path,true);
      if (req.method === 'POST' && publicPost.test(path) && req.headers.origin === 'https://' + host &&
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
  }).listen(port,'127.0.0.1');
}
listen('devz.tabrik.app',18502,false);
listen('apiz.tabrik.app',18503,true);
