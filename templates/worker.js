/**
 * Fusion Learning Plan — Worker
 *
 * Serves index.html and handles the progress API.
 * Auth is cookie-based: a session token is derived server-side from API_KEY
 * and set as an HttpOnly cookie when the page is first served.
 * The browser attaches the cookie automatically on every same-origin request —
 * no secret is ever sent to or stored in the client.
 *
 * Routes
 *   GET  /           → serve index.html + Set-Cookie
 *   GET  /progress   → return { checked, lastUpdated }   (requires valid cookie)
 *   POST /progress   → save  { checked }                 (requires valid cookie)
 */

const KV_KEY      = 'user-progress';
const COOKIE_NAME = 'fusion_session';

// ── Session token ─────────────────────────────────────────────────────────────
// Derived deterministically from API_KEY using HMAC-SHA-256.
// Stays server-side — never embedded in the HTML.
async function deriveSessionToken(apiKey) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(apiKey),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig    = await crypto.subtle.sign('HMAC', key, enc.encode('fusion-session-v1'));
  const bytes  = new Uint8Array(sig);
  return [...bytes].map(b => b.toString(16).padStart(2, '0')).join('');
}

// ── Cookie helpers ────────────────────────────────────────────────────────────
function getCookie(request, name) {
  const header = request.headers.get('Cookie') || '';
  const match  = header.match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
  return match ? match[1] : null;
}

function sessionCookieHeader(token) {
  // HttpOnly    → JS cannot read it (XSS protection)
  // SameSite=Strict → not sent on cross-site requests (CSRF protection)
  // Secure      → HTTPS only in production
  return `${COOKIE_NAME}=${token}; Path=/; HttpOnly; SameSite=Strict; Secure`;
}

// ── Response helpers ──────────────────────────────────────────────────────────
function jsonResponse(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', ...extraHeaders },
  });
}

// ── Main handler ──────────────────────────────────────────────────────────────
export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    const sessionToken = await deriveSessionToken(env.API_KEY);

    // ── Serve HTML (GET /) ────────────────────────────────────────────────────
    if (pathname === '/' || pathname === '/index.html') {
      // Fetch the static asset from the ASSETS binding
      const asset    = await env.ASSETS.fetch(new Request(new URL('/index.html', request.url)));
      const html     = await asset.text();
      return new Response(html, {
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-store',                     // always fresh
          'Set-Cookie':    sessionCookieHeader(sessionToken),
        },
      });
    }

    // ── Progress API ──────────────────────────────────────────────────────────
    if (pathname === '/progress') {
      // Auth: verify session cookie
      const cookie = getCookie(request, COOKIE_NAME);
      if (!cookie || cookie !== sessionToken) {
        return jsonResponse({ error: 'Unauthorized' }, 401);
      }

      // GET /progress — load from KV
      if (request.method === 'GET') {
        const raw  = await env.PROGRESS_KV.get(KV_KEY);
        const data = raw ? JSON.parse(raw) : { checked: {}, lastUpdated: null };
        return jsonResponse(data);
      }

      // POST /progress — save to KV
      if (request.method === 'POST') {
        let body;
        try {
          body = await request.json();
        } catch {
          return jsonResponse({ error: 'Invalid JSON' }, 400);
        }
        const record = {
          checked:     body.checked || {},
          lastUpdated: new Date().toISOString(),
        };
        await env.PROGRESS_KV.put(KV_KEY, JSON.stringify(record));
        return jsonResponse({ ok: true, lastUpdated: record.lastUpdated });
      }

      return jsonResponse({ error: 'Method not allowed' }, 405);
    }

    // ── All other static assets ───────────────────────────────────────────────
    return env.ASSETS.fetch(request);
  },
};
