/**
 * Local CORS proxy for web development.
 * Forwards all requests to the real API and adds CORS headers so the browser
 * running at http://localhost:8081 can reach https://hrisapi.clms.in.
 *
 * Run:  node scripts/dev-proxy.cjs
 * Then: set EXPO_PUBLIC_API_BASE_URL=http://localhost:8010 in .env.local
 */

const http = require('http');
const https = require('https');

const fs = require('fs');
const path = require('path');

function resolveTargetHost() {
  if (process.env.TARGET_HOST) return process.env.TARGET_HOST;
  try {
    const envPath = path.resolve(__dirname, '..', '.env');
    if (fs.existsSync(envPath)) {
      const content = fs.readFileSync(envPath, 'utf8');
      const match = content.match(/^EXPO_PUBLIC_API_BASE_URL\s*=\s*https?:\/\/([^\/\s:]+)/m);
      if (match && match[1]) return match[1];
    }
  } catch {}
  return 'api1.clms.in';
}

const TARGET_HOST = resolveTargetHost();
const TARGET_PORT = 443;
const PROXY_PORT = 8010;
const ALLOWED_ORIGIN = 'http://localhost:8081';

let savedSessionCookie = '';
let savedXsrfCookie = '';

const server = http.createServer((req, res) => {
  // ── CORS headers ─────────────────────────────────────────────────────────
  const origin = req.headers.origin || ALLOWED_ORIGIN;
  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, PATCH, OPTIONS');

  const requestedHeaders = req.headers['access-control-request-headers'];
  res.setHeader(
    'Access-Control-Allow-Headers',
    requestedHeaders || 'Content-Type, X-XSRF-TOKEN, Cookie, Authorization, X-Requested-With, X-user, X-Tenant, x-user, x-tenant'
  );
  res.setHeader('Access-Control-Expose-Headers', 'Set-Cookie');

  // Preflight
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  console.log(`[proxy] ${req.method} ${req.url}`);

  if (req.url && req.url.includes('/bff/logout')) {
    savedSessionCookie = '';
    savedXsrfCookie = '';
  }

  // ── Forward to real API ───────────────────────────────────────────────────
  const headers = { ...req.headers, host: TARGET_HOST };

  // Rewrite Origin and Referer so the target backend does not reject POSTs with 403
  if (headers.origin) {
    headers.origin = `https://${TARGET_HOST}`;
  }
  if (headers.referer) {
    headers.referer = `https://${TARGET_HOST}/`;
  }

  // Ensure XSRF-TOKEN and SESSION are present in the forwarded Cookie header
  const xsrfToken = headers['x-xsrf-token'] || headers['X-XSRF-TOKEN'];
  const xsrfPart = xsrfToken ? `XSRF-TOKEN=${xsrfToken}` : savedXsrfCookie;

  let cookieStr = headers.cookie || '';
  if (xsrfPart && !cookieStr.includes('XSRF-TOKEN=')) {
    cookieStr = cookieStr ? `${xsrfPart}; ${cookieStr}` : xsrfPart;
  }
  if (savedSessionCookie && !cookieStr.includes('SESSION=')) {
    cookieStr = cookieStr ? `${savedSessionCookie}; ${cookieStr}` : savedSessionCookie;
  }
  if (cookieStr) {
    headers.cookie = cookieStr;
  }

  const options = {
    hostname: TARGET_HOST,
    port: TARGET_PORT,
    path: req.url,
    method: req.method,
    headers,
  };

  const proxyReq = https.request(options, (proxyRes) => {
    console.log(`[proxy] ← ${proxyRes.statusCode} ${req.method} ${req.url}`);

    // Forward Set-Cookie but strip Secure, Domain, and fix SameSite so localhost can store it
    const rawCookies = proxyRes.headers['set-cookie'];
    if (rawCookies) {
      rawCookies.forEach((c) => {
        const sessionMatch = c.match(/(SESSION=[^;]+)/);
        if (sessionMatch) savedSessionCookie = sessionMatch[1];
        const xsrfMatch = c.match(/(XSRF-TOKEN=[^;]+)/);
        if (xsrfMatch) savedXsrfCookie = xsrfMatch[1];
      });

      const patched = rawCookies.map((c) =>
        c
          .replace(/;\s*Secure/gi, '')
          .replace(/;\s*Domain=[^;]+/gi, '')
          .replace(/SameSite=None/gi, 'SameSite=Lax')
      );
      res.setHeader('Set-Cookie', patched);
    }

    // Forward all other headers
    Object.entries(proxyRes.headers).forEach(([key, value]) => {
      if (key.toLowerCase() !== 'set-cookie') res.setHeader(key, value);
    });

    res.writeHead(proxyRes.statusCode);
    proxyRes.pipe(res);
  });

  proxyReq.on('error', (err) => {
    console.error('[proxy] error:', err.message);
    res.writeHead(502);
    res.end(`Proxy error: ${err.message}`);
  });

  req.pipe(proxyReq);
});

server.listen(PROXY_PORT, '127.0.0.1', () => {
  console.log(`\n✅ Dev proxy running on http://localhost:${PROXY_PORT}`);
  console.log(`   Forwarding → https://${TARGET_HOST}\n`);
  console.log(`   Make sure .env.local has:`);
  console.log(`   EXPO_PUBLIC_API_BASE_URL=http://localhost:${PROXY_PORT}\n`);
});
